import {
  type ApprovalDecisionPolicies,
  type ApprovalItem,
  type ApprovalsListQuery,
  buildEntityLink,
  type CreateApprovalInput,
  type DecideApprovalInput,
  err,
  hasPermission,
  ok,
  parseApprovalDecisionPolicies,
  type Result,
  type UpdateRecordInput,
  UpdateRecordInputSchema,
  validateApprovalDecisionNote,
  WILDCARD_PERMISSION,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
  WebhookEmitter,
} from "../../../shared/ports";
import { logActorAudit } from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { UsersRepository } from "../../users/domain/users.port";
import type { ApprovalsRepository } from "../domain/approvals.port";

export class ApprovalsService {
  private readonly decisionPolicies: ApprovalDecisionPolicies;

  constructor(
    private readonly repo: ApprovalsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly usersRepo?: UsersRepository,
    private readonly webhooks?: WebhookEmitter,
    private readonly rbacRepo?: RbacRepository,
    approvalDecisionPolicies?: ApprovalDecisionPolicies,
  ) {
    this.decisionPolicies = parseApprovalDecisionPolicies(
      approvalDecisionPolicies,
    );
  }

  getDecisionPolicies(): ApprovalDecisionPolicies {
    return this.decisionPolicies;
  }

  list(workspaceId: string, filters: ApprovalsListQuery) {
    return this.repo.list(workspaceId, filters);
  }

  async findById(workspaceId: string, id: string) {
    const res = await this.repo.findById(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Approval not found" } as const);
    }
    return ok(res.data);
  }

  private async validateAssigneeRole(
    wsId: string,
    assigneeRoleId?: string,
  ): Promise<Result<void, DomainError>> {
    if (!assigneeRoleId) return ok(undefined);
    if (!this.rbacRepo) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Assignee role cannot be validated",
      } as const);
    }
    const roleRes = await this.rbacRepo.findRole(wsId, assigneeRoleId);
    if (!roleRes.ok) return roleRes;
    if (!roleRes.data) {
      return err({
        type: "NOT_FOUND",
        message: "Assignee role not found",
      } as const);
    }
    return ok(undefined);
  }

  async create(
    actor: AuthContextUser,
    input: CreateApprovalInput,
  ): Promise<Result<ApprovalItem, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const roleCheck = await this.validateAssigneeRole(
      wsId,
      input.assigneeRoleId,
    );
    if (!roleCheck.ok) return roleCheck;
    const res = await this.repo.create(wsId, input, {
      id: actor.id,
      name: actor.name,
    });
    if (!res.ok) return res;
    await logActorAudit(this.audit, actor, {
      action: "approvals.create",
      resource: "approvals",
      targetId: res.data.id,
      severity: "info",
      metadata: { after: { code: res.data.code, title: input.title } },
    });
    if (this.usersRepo) {
      const usersRes = await this.usersRepo.list(wsId, {
        page: 1,
        pageSize: 50,
        status: "active",
      });
      if (usersRes.ok) {
        const approvers = usersRes.data.items.filter(
          (u) =>
            u.id !== actor.id &&
            u.roles.some((r) => r.id === input.assigneeRoleId),
        );
        const actionUrl = buildEntityLink({
          entityType: "approval",
          entityId: res.data.id,
        });
        for (const u of approvers) {
          await this.notifications.dispatch({
            workspaceId: wsId,
            userId: u.id,
            titleKey: "notifications.approvalRequested",
            bodyParams: { code: res.data.code, title: res.data.title },
            type: "info",
            category: "approvals",
            actorId: actor.id,
            actorName: actor.name,
            entityType: "approval",
            entityId: res.data.id,
            actionUrl,
            actionMeta: {
              approvalId: res.data.id,
              quickActions: ["approve", "reject"],
            },
          });
        }
      }
    }
    if (this.webhooks) {
      try {
        await this.webhooks.emitEvent(wsId, "approvals.created", {
          approvalId: res.data.id,
          code: res.data.code,
          title: res.data.title,
          targetResource: res.data.targetResource,
          targetId: res.data.targetId,
        });
      } catch {
        // ignore webhook failures
      }
    }
    return res;
  }

  private checkCanDecide(
    actor: AuthContextUser,
    existing: ApprovalItem,
  ): Result<void, DomainError> {
    if (existing.requesterId === actor.id) {
      return err({
        type: "FORBIDDEN",
        message: "You cannot decide your own approval request",
      });
    }
    const actorRoleIds = actor.effectiveRoleIds ?? actor.roles.map((r) => r.id);
    if (
      !(
        hasPermission(actor.permissions, WILDCARD_PERMISSION) ||
        actorRoleIds.includes(existing.assigneeRoleId)
      )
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
    return ok(undefined);
  }

  private parseApprovedRecordPatch(
    existing: ApprovalItem,
    decision: DecideApprovalInput["decision"],
  ): Result<UpdateRecordInput | undefined, DomainError> {
    if (decision !== "approved" || existing.targetResource !== "records") {
      return ok(undefined);
    }
    if (!existing.payloadAfter) return ok(undefined);
    const parsed = UpdateRecordInputSchema.safeParse(existing.payloadAfter);
    if (!parsed.success) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Approval payloadAfter is invalid",
      } as const);
    }
    return ok(parsed.data);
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
    const canDecide = this.checkCanDecide(actor, existing);
    if (!canDecide.ok) return canDecide;
    const noteCheck = validateApprovalDecisionNote(
      this.decisionPolicies,
      existing.targetResource,
      input.decision,
      input.decisionNote,
    );
    if (!noteCheck.valid) {
      return err({
        type: "VALIDATION_ERROR",
        message: noteCheck.message,
      } as const);
    }
    const normalizedInput: DecideApprovalInput =
      noteCheck.trimmedNote !== undefined
        ? { ...input, decisionNote: noteCheck.trimmedNote }
        : input;
    const patchRes = this.parseApprovedRecordPatch(
      existing,
      normalizedInput.decision,
    );
    if (!patchRes.ok) return patchRes;
    const approvedRecordPatch = patchRes.data;
    const applyRecord = approvedRecordPatch
      ? { recordId: existing.targetId, patch: approvedRecordPatch }
      : undefined;
    const decideRes = await this.repo.decide(
      wsId,
      id,
      normalizedInput,
      actor.email,
      applyRecord,
    );
    if (!decideRes.ok) return decideRes;
    if (!decideRes.data) {
      return err({
        type: "CONFLICT",
        message: "Approval request has already been decided",
      });
    }
    await logActorAudit(this.audit, actor, {
      action: `approvals.${input.decision}`,
      resource: "approvals",
      targetId: id,
      severity: input.decision === "rejected" ? "warning" : "info",
      metadata: {
        before: { status: existing.status },
        after: {
          status: input.decision,
          decisionNote: normalizedInput.decisionNote,
        },
      },
    });
    await this.notifications.dispatch({
      workspaceId: wsId,
      userId: existing.requesterId,
      titleKey: "notifications.approvalDecided",
      bodyParams: { code: existing.code, decision: input.decision },
      type: input.decision === "approved" ? "success" : "warning",
      category: "approvals",
      actorId: actor.id,
      actorName: actor.name,
      entityType: "approval",
      entityId: id,
      actionUrl: buildEntityLink({
        entityType: "approval",
        entityId: id,
      }),
    });
    if (applyRecord) {
      await logActorAudit(this.audit, actor, {
        action: "records.update_via_approval",
        resource: "records",
        targetId: existing.targetId,
        severity: "info",
        metadata: { approvalId: id, after: applyRecord.patch },
      });
    }
    if (this.webhooks) {
      try {
        await this.webhooks.emitEvent(wsId, "approvals.decided", {
          approvalId: id,
          code: existing.code,
          decision: input.decision,
          targetResource: existing.targetResource,
          targetId: existing.targetId,
        });
      } catch {
        // ignore webhook failures
      }
    }
    return ok(decideRes.data);
  }
}
