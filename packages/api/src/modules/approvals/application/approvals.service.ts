import {
  type ApprovalItem,
  type CreateApprovalInput,
  type DecideApprovalInput,
  err,
  hasPermission,
  ok,
  type Result,
  WILDCARD_PERMISSION,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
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

  list(workspaceId: string, filters: { status?: string }) {
    return this.repo.list(workspaceId, filters);
  }

  async create(
    actor: AuthContextUser,
    input: CreateApprovalInput,
  ): Promise<Result<ApprovalItem, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.create(wsId, input, {
      id: actor.id,
      name: actor.name,
    });
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "approvals.create",
      resource: "approvals",
      targetId: res.data.id,
      severity: "info",
      metadata: { after: { code: res.data.code, title: input.title } },
    });
    return res;
  }

  async decide(
    actor: AuthContextUser,
    id: string,
    input: DecideApprovalInput,
  ): Promise<Result<ApprovalItem, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const foundRes = await this.repo.findById(wsId, id);
    if (!foundRes.ok) return foundRes;
    const existing = foundRes.data;
    if (!existing) {
      return err({ type: "NOT_FOUND", message: "Approval not found" });
    }
    if (existing.requesterId === actor.id) {
      return err({
        type: "FORBIDDEN",
        message: "You cannot decide your own approval request",
      });
    }
    const actorRoleIds = actor.effectiveRoleIds ?? actor.roles.map((r) => r.id);
    if (
      !hasPermission(actor.permissions, WILDCARD_PERMISSION) &&
      !actorRoleIds.includes(existing.assigneeRoleId)
    ) {
      return err({
        type: "FORBIDDEN",
        message: "You do not hold the assigned approver role",
      });
    }
    if (existing.status !== "pending") {
      return err({
        type: "CONFLICT",
        message: "Approval request has already been decided",
      });
    }
    const decideRes = await this.repo.decide(wsId, id, input, actor.email);
    if (!decideRes.ok) return decideRes;
    if (!decideRes.data) {
      return err({
        type: "CONFLICT",
        message: "Approval request has already been decided",
      });
    }
    await Promise.all([
      this.audit.log({
        workspaceId: wsId,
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
        workspaceId: wsId,
        userId: existing.requesterId,
        titleKey: "approvals.title",
        bodyParams: { code: existing.code, decision: input.decision },
        type: input.decision === "approved" ? "success" : "warning",
      }),
    ]);
    return ok(decideRes.data);
  }
}
