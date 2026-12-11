import {
  type BulkRecordActionInput,
  type CreateRecordInput,
  err,
  hasPermission,
  ok,
  type RecordsQuery,
  type StrutRecord,
  type UpdateRecordInput,
} from "@strut/core";
import {
  type AuditLogger,
  type AuthContextUser,
  logActorAudit,
  type NotificationDispatcher,
  type WebhookEmitter,
} from "../../../shared/ports";
import type { RecordsRepository } from "../domain/records.port";

const notFound = (message: string) =>
  err({ type: "NOT_FOUND", message } as const);

const recordMissing = () => notFound("Record not found");

const recordAuditSnap = (
  r: Pick<StrutRecord, "status" | "priority" | "title">,
) => ({
  status: r.status,
  priority: r.priority,
  title: r.title,
});

export class RecordsService {
  constructor(
    private readonly repo: RecordsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly webhooks?: WebhookEmitter,
  ) {}

  list(workspaceId: string, query: RecordsQuery) {
    return this.repo.list(workspaceId, query);
  }

  async findById(workspaceId: string, id: string) {
    const res = await this.repo.findById(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) return recordMissing();
    return ok(res.data);
  }

  async remove(actor: AuthContextUser, id: string) {
    const res = await this.repo.bulk(actor.activeWorkspaceId, {
      ids: [id],
      action: "delete",
    });
    if (!res.ok) return res;
    if (res.data === 0) return recordMissing();
    await logActorAudit(this.audit, actor, {
      action: "records.delete",
      resource: "records",
      targetId: id,
      metadata: null,
    });
    return ok({ deleted: true });
  }

  async create(actor: AuthContextUser, input: CreateRecordInput) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.create(wsId, input);
    if (!res.ok) return res;
    await logActorAudit(this.audit, actor, {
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
    const updatedRes = await this.repo.update(wsId, id, input);
    if (!updatedRes.ok) return updatedRes;
    const { before, after: updated } = updatedRes.data;
    if (!updated) return recordMissing();
    await logActorAudit(this.audit, actor, {
      action: "records.update",
      resource: "records",
      targetId: id,
      metadata: {
        before: before ? recordAuditSnap(before) : undefined,
        after: recordAuditSnap(updated),
      },
    });
    return ok(updated);
  }

  async importMany(actor: AuthContextUser, items: CreateRecordInput[]) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.importMany(wsId, items);
    if (!res.ok) return res;
    await logActorAudit(this.audit, actor, {
      action: "records.import",
      resource: "records",
      targetId: "batch",
      metadata: { count: res.data },
    });
    return ok({ imported: res.data });
  }

  async listComments(workspaceId: string, recordId: string) {
    const res = await this.repo.listComments(workspaceId, recordId);
    if (!res.ok) return res;
    if (res.data === null) return recordMissing();
    return ok(res.data);
  }

  async addComment(actor: AuthContextUser, recordId: string, body: string) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.addComment(
      wsId,
      recordId,
      actor.id,
      actor.name,
      body,
    );
    if (!res.ok) return res;
    if (res.data === null) return recordMissing();
    await logActorAudit(this.audit, actor, {
      action: "records.comment",
      resource: "records",
      targetId: recordId,
      metadata: { commentId: res.data.id },
    });
    return ok(res.data);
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
    if (!res.data) return notFound("Saved view not found");
    return ok({ deleted: true });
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
    const res = await this.repo.bulk(actor.activeWorkspaceId, input);
    if (!res.ok) return res;
    await logActorAudit(this.audit, actor, {
      action: `records.bulk.${input.action}`,
      resource: "records",
      targetId: null,
      severity: input.action === "delete" ? "warning" : "info",
      metadata: {
        ids: input.ids,
        affected: res.data,
        status: input.action === "setStatus" ? input.status : undefined,
      },
    });
    await this.notifications.dispatch({
      workspaceId: actor.activeWorkspaceId,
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
    });
    return ok({ affected: res.data });
  }
}
