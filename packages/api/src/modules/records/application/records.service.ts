import {
  type BulkRecordActionInput,
  type CreateRecordInput,
  hasPermission,
  type RecordsQuery,
  type UpdateRecordInput,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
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
    const created = await this.repo.create(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.create",
      resource: "records",
      targetId: created.id,
      metadata: { code: created.code },
    });
    return created;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateRecordInput) {
    const updated = await this.repo.update(id, input);
    if (!updated) {
      throw new AppError("RECORD_NOT_FOUND", "Record not found", 404);
    }
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "records.update",
      resource: "records",
      targetId: id,
      metadata: input as Record<string, unknown>,
    });
    return updated;
  }

  async bulk(actor: AuthContextUser, input: BulkRecordActionInput) {
    if (
      input.action === "delete" &&
      !hasPermission(actor.permissions, "records:delete")
    ) {
      throw new AppError(
        "FORBIDDEN",
        "You do not have permission to delete records",
        403,
      );
    }
    const affected = await this.repo.bulk(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: `records.bulk.${input.action}`,
      resource: "records",
      targetId: null,
      metadata: { ids: input.ids, affected, status: input.status },
    });
    await this.notifications.dispatch({
      userId: actor.id,
      titleKey: "notifications.recordsBulk",
      bodyParams: { action: input.action, count: affected },
      type: "info",
    });
    return { affected };
  }
}
