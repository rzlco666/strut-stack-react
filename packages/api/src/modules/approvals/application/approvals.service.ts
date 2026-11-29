import {
  type CreateApprovalInput,
  type DecideApprovalInput,
  hasPermission,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { ApprovalsRepository } from "../domain/approvals.port";

export class ApprovalsService {
  constructor(
    private readonly repo: ApprovalsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
  ) {}

  list(filters: { status?: string; workspaceId?: string }) {
    return this.repo.list(filters);
  }

  async create(actor: AuthContextUser, input: CreateApprovalInput) {
    const created = await this.repo.create(input, {
      id: actor.id,
      name: actor.name,
    });
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "approvals.create",
      resource: "approvals",
      targetId: created.id,
      severity: "info",
      metadata: { after: { code: created.code, title: input.title } },
    });
    return created;
  }

  async decide(actor: AuthContextUser, id: string, input: DecideApprovalInput) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new AppError("NOT_FOUND", "Approval not found", 404);
    if (existing.requesterId === actor.id) {
      throw new AppError(
        "FORBIDDEN",
        "You cannot decide your own approval request",
        403,
      );
    }
    const actorRoleIds = actor.effectiveRoleIds ?? actor.roles.map((r) => r.id);
    if (
      !hasPermission(actor.permissions, WILDCARD_PERMISSION) &&
      !actorRoleIds.includes(existing.assigneeRoleId)
    ) {
      throw new AppError(
        "FORBIDDEN",
        "You do not hold the assigned approver role",
        403,
      );
    }
    if (existing.status !== "pending") {
      throw new AppError(
        "CONFLICT",
        "Approval request has already been decided",
        409,
      );
    }
    const updated = await this.repo.decide(id, input, actor.email);
    if (!updated) {
      throw new AppError(
        "CONFLICT",
        "Approval request has already been decided",
        409,
      );
    }
    await Promise.all([
      this.audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: `approvals.${input.decision}`,
        resource: "approvals",
        targetId: id,
        severity: input.decision === "rejected" ? "warning" : "info",
        metadata: {
          before: { status: existing.status },
          after: {
            status: input.decision,
            decisionNote: input.decisionNote,
          },
        },
      }),
      this.notifications.dispatch({
        userId: existing.requesterId,
        titleKey: "approvals.title",
        bodyParams: { code: existing.code, decision: input.decision },
        type: input.decision === "approved" ? "success" : "warning",
      }),
    ]);
    return updated;
  }
}
