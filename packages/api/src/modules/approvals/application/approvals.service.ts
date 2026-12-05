import {
  type ApprovalItem,
  buildEntityLink,
  type CreateApprovalInput,
  type DecideApprovalInput,
  err,
  hasPermission,
  ok,
  type Result,
  UpdateRecordInputSchema,
  WILDCARD_PERMISSION,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
  WebhookEmitter,
} from "../../../shared/ports";
import type { RecordsRepository } from "../../records/domain/records.port";
import type { UsersRepository } from "../../users/domain/users.port";
import type { ApprovalsRepository } from "../domain/approvals.port";

export class ApprovalsService {
  constructor(
    private readonly repo: ApprovalsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly usersRepo?: UsersRepository,
    private readonly recordsRepo?: RecordsRepository,
    private readonly webhooks?: WebhookEmitter,
  ) {}

  list(workspaceId: string, filters: { status?: string }) {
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
        await Promise.all(
          approvers.map((u) =>
            this.notifications.dispatch({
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
            }),
          ),
        );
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
      }),
    ]);
    if (
      input.decision === "approved" &&
      existing.targetResource === "records" &&
      existing.payloadAfter &&
      this.recordsRepo
    ) {
      const parsed = UpdateRecordInputSchema.safeParse(existing.payloadAfter);
      if (parsed.success) {
        const updRes = await this.recordsRepo.update(
          wsId,
          existing.targetId,
          parsed.data,
        );
        if (updRes.ok && updRes.data) {
          await this.audit.log({
            workspaceId: wsId,
            actorId: actor.id,
            actorEmail: actor.email,
            action: "records.update_via_approval",
            resource: "records",
            targetId: existing.targetId,
            severity: "info",
            metadata: { approvalId: id, after: parsed.data },
          });
        }
      }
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
