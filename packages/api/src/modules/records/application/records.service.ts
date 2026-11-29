import {
  type BulkRecordActionInput,
  type CreateRecordInput,
  err,
  hasPermission,
  ok,
  type RecordsQuery,
  type UpdateRecordInput,
} from "@strut/core";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { RecordsRepository } from "../domain/records.port";

export class RecordsService {
  constructor(
    private readonly repo: RecordsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
  ) {}

  list(query: RecordsQuery) {
    return this.repo.list(query);
  }

  async create(actor: AuthContextUser, input: CreateRecordInput) {
    const res = await this.repo.create(input);
    if (!res.ok) return res;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.create",
      resource: "records",
      targetId: res.data.id,
      metadata: { code: res.data.code },
    });
    return res;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateRecordInput) {
    const beforeRes = await this.repo.findById(id);
    const before = beforeRes.ok ? beforeRes.data : null;
    const updatedRes = await this.repo.update(id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({
        type: "RECORD_NOT_FOUND",
        message: "Record not found",
      } as const);
    }
    const updated = updatedRes.data;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.update",
      resource: "records",
      targetId: id,
      metadata: {
        before: before
          ? {
              status: before.status,
              priority: before.priority,
              title: before.title,
            }
          : undefined,
        after: {
          status: updated.status,
          priority: updated.priority,
          title: updated.title,
        },
      },
    });
    return ok(updated);
  }

  async importMany(actor: AuthContextUser, items: CreateRecordInput[]) {
    const res = await this.repo.importMany(items);
    if (!res.ok) return res;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.import",
      resource: "records",
      targetId: "batch",
      metadata: { count: res.data },
    });
    return ok({ imported: res.data });
  }

  listComments(recordId: string) {
    return this.repo.listComments(recordId);
  }

  async addComment(actor: AuthContextUser, recordId: string, body: string) {
    const recRes = await this.repo.findById(recordId);
    if (!recRes.ok) return recRes;
    if (!recRes.data) {
      return err({
        type: "RECORD_NOT_FOUND",
        message: "Record not found",
      } as const);
    }
    const commentRes = await this.repo.addComment(
      recordId,
      actor.id,
      actor.name,
      body,
    );
    if (!commentRes.ok) return commentRes;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.comment",
      resource: "records",
      targetId: recordId,
      metadata: { commentId: commentRes.data.id },
    });
    return commentRes;
  }

  listViews(userId: string) {
    return this.repo.listViews(userId);
  }

  createView(userId: string, name: string, filters: Record<string, unknown>) {
    return this.repo.createView(userId, name, filters);
  }

  deleteView(userId: string, viewId: string) {
    return this.repo.deleteView(userId, viewId);
  }

  async bulk(actor: AuthContextUser, input: BulkRecordActionInput) {
    if (
      input.action === "delete" &&
      !hasPermission(actor.permissions, "records:delete")
    ) {
      return err({
        type: "FORBIDDEN",
        message: "You do not have permission to delete records",
      } as const);
    }
    const res = await this.repo.bulk(input);
    if (!res.ok) return res;
    const affected = res.data;
    await Promise.all([
      this.audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: `records.bulk.${input.action}`,
        resource: "records",
        targetId: null,
        metadata: { ids: input.ids, affected, status: input.status },
      }),
      this.notifications.dispatch({
        userId: actor.id,
        titleKey: "notifications.recordsBulk",
        bodyParams: { action: input.action, count: affected },
        type: "info",
      }),
    ]);
    return ok({ affected });
  }
}
