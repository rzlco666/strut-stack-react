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
  WebhookEmitter,
} from "../../../shared/ports";
import type { RecordsRepository } from "../domain/records.port";

export class RecordsService {
  constructor(
    private readonly repo: RecordsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly webhooks?: WebhookEmitter,
  ) {}

  list(workspaceId: string, query: RecordsQuery) {
    return this.repo.list(workspaceId, { ...query, workspaceId });
  }

  async findById(workspaceId: string, id: string) {
    const res = await this.repo.findById(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Record not found" } as const);
    }
    return ok(res.data);
  }

  async remove(actor: AuthContextUser, id: string) {
    const res = await this.repo.bulk(actor.activeWorkspaceId, {
      ids: [id],
      action: "delete",
    });
    if (!res.ok) return res;
    if (res.data === 0) {
      return err({ type: "NOT_FOUND", message: "Record not found" } as const);
    }
    await this.audit.log({
      workspaceId: actor.activeWorkspaceId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.delete",
      resource: "records",
      targetId: id,
      metadata: null,
    });
    return ok({ deleted: true });
  }

  private async checkRecordQuota(workspaceId: string, incomingCount: number) {
    const [countRes, limitRes] = await Promise.all([
      this.repo.countRecords(workspaceId),
      this.repo.getRecordLimit(workspaceId),
    ]);
    if (!countRes.ok) return countRes;
    if (!limitRes.ok) return limitRes;
    if (countRes.data + incomingCount > limitRes.data) {
      return err({
        type: "QUOTA_EXCEEDED",
        message: `Workspace record limit (${limitRes.data}) reached`,
      } as const);
    }
    return ok(undefined);
  }

  async create(actor: AuthContextUser, input: CreateRecordInput) {
    const wsId = actor.activeWorkspaceId;
    const quota = await this.checkRecordQuota(wsId, 1);
    if (!quota.ok) return quota;
    const res = await this.repo.create(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.create",
      resource: "records",
      targetId: res.data.id,
      metadata: { code: res.data.code },
    });
    if (this.webhooks) {
      try {
        await this.webhooks.emitEvent(wsId, "records.created", {
          recordId: res.data.id,
          code: res.data.code,
          title: res.data.title,
        });
      } catch {
        // ignore webhook failures
      }
    }
    return res;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateRecordInput) {
    const wsId = actor.activeWorkspaceId;
    const beforeRes = await this.repo.findById(wsId, id);
    const before = beforeRes.ok ? beforeRes.data : null;
    const updatedRes = await this.repo.update(wsId, id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({
        type: "RECORD_NOT_FOUND",
        message: "Record not found",
      } as const);
    }
    const updated = updatedRes.data;
    await this.audit.log({
      workspaceId: wsId,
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
    const wsId = actor.activeWorkspaceId;
    const quota = await this.checkRecordQuota(wsId, items.length);
    if (!quota.ok) return quota;
    const res = await this.repo.importMany(wsId, items);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.import",
      resource: "records",
      targetId: "batch",
      metadata: { count: res.data },
    });
    return ok({ imported: res.data });
  }

  listComments(workspaceId: string, recordId: string) {
    return this.repo.listComments(workspaceId, recordId);
  }

  async addComment(actor: AuthContextUser, recordId: string, body: string) {
    const wsId = actor.activeWorkspaceId;
    const recRes = await this.repo.findById(wsId, recordId);
    if (!recRes.ok) return recRes;
    if (!recRes.data) {
      return err({
        type: "RECORD_NOT_FOUND",
        message: "Record not found",
      } as const);
    }
    const res = await this.repo.addComment(
      wsId,
      recordId,
      actor.id,
      actor.name,
      body,
    );
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.comment",
      resource: "records",
      targetId: recordId,
      metadata: { commentId: res.data.id },
    });
    return res;
  }

  listViews(workspaceId: string, userId: string) {
    return this.repo.listViews(workspaceId, userId);
  }

  createView(
    workspaceId: string,
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    return this.repo.createView(workspaceId, userId, name, filters);
  }

  async deleteView(workspaceId: string, userId: string, viewId: string) {
    const res = await this.repo.deleteView(workspaceId, userId, viewId);
    if (!res.ok) return res;
    if (!res.data) {
      return err({
        type: "NOT_FOUND",
        message: "Saved view not found",
      } as const);
    }
    return ok({ deleted: true });
  }

  async bulk(actor: AuthContextUser, input: BulkRecordActionInput) {
    const wsId = actor.activeWorkspaceId;
    if (
      input.action === "delete" &&
      !hasPermission(actor.permissions, "records:delete")
    ) {
      return err({
        type: "FORBIDDEN",
        message: "You do not have permission to delete records",
      } as const);
    }
    if (input.action === "setStatus" && !input.status) {
      return err({
        type: "VALIDATION_ERROR",
        message: "status is required when action is setStatus",
      } as const);
    }
    const res = await this.repo.bulk(wsId, input);
    if (!res.ok) return res;
    await Promise.all([
      this.audit.log({
        workspaceId: wsId,
        actorId: actor.id,
        actorEmail: actor.email,
        action: `records.bulk.${input.action}`,
        resource: "records",
        targetId: null,
        severity: input.action === "delete" ? "warning" : "info",
        metadata: { ids: input.ids, affected: res.data, status: input.status },
      }),
      this.notifications.dispatch({
        workspaceId: wsId,
        userId: actor.id,
        titleKey: "notifications.bulkComplete",
        bodyParams: { count: res.data, action: input.action },
        type: "info",
        category: "records",
        actorId: actor.id,
        actorName: actor.name,
        entityType: "record",
        entityId: null,
        actionUrl: "/dashboard/data",
      }),
    ]);
    return ok({ affected: res.data });
  }
}
