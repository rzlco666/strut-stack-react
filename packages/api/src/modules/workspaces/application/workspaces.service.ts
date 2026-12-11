import {
  type CreateWorkspaceInput,
  err,
  ok,
  type Result,
  type UpdateWorkspaceInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import { logActorAudit } from "../../../shared/ports";
import type { WorkspacesRepository } from "../domain/workspaces.port";

export class WorkspacesService {
  constructor(
    private readonly repo: WorkspacesRepository,
    private readonly audit: AuditLogger,
  ) {}

  list(actor: AuthContextUser) {
    if (actor.isPlatformAdmin) return this.repo.list();
    return this.repo.list(actor.workspaces.map((w) => w.id));
  }

  async create(actor: AuthContextUser, input: CreateWorkspaceInput) {
    if (!actor.isPlatformAdmin) {
      return err({
        type: "FORBIDDEN",
        message: "Only platform administrators can provision new workspaces",
      } as const);
    }
    const res = await this.repo.create(input, actor.id);
    if (!res.ok) return res;
    const auditRes = await logActorAudit(this.audit, actor, {
      workspaceId: res.data.id,
      action: "workspaces.create",
      resource: "workspaces",
      targetId: res.data.id,
      severity: "info",
      metadata: { after: input },
    });
    if (!auditRes.ok) return auditRes;
    return res;
  }

  async update(
    actor: AuthContextUser,
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<
    Result<
      NonNullable<
        Awaited<ReturnType<WorkspacesRepository["update"]>> extends Result<
          infer U,
          DomainError
        >
          ? U
          : never
      >,
      DomainError
    >
  > {
    if (!actor.isPlatformAdmin) {
      if (id !== actor.activeWorkspaceId) {
        return err({
          type: "FORBIDDEN",
          message: "You can only update your active workspace",
        });
      }
      if (
        input.status !== undefined ||
        input.plan !== undefined ||
        input.seatLimit !== undefined ||
        input.recordLimit !== undefined ||
        input.webhookLimit !== undefined
      ) {
        return err({
          type: "FORBIDDEN",
          message:
            "Only platform administrators can modify workspace plan, quotas, or status",
        });
      }
    }
    const res = await this.repo.update(id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Workspace not found" });
    }
    const auditRes = await logActorAudit(this.audit, actor, {
      workspaceId: id,
      action: "workspaces.update",
      resource: "workspaces",
      targetId: id,
      severity: input.status === "suspended" ? "warning" : "info",
      metadata: { after: input },
    });
    if (!auditRes.ok) return auditRes;
    if (input.status !== undefined) {
      const bumpRes = await this.repo.bumpAuthzVersion(id);
      if (!bumpRes.ok) return bumpRes;
    }
    return ok(res.data);
  }

  async switchWorkspace(
    actor: AuthContextUser,
    workspaceId: string,
  ): Promise<Result<{ workspaceId: string }, DomainError>> {
    const hasAccess =
      actor.isPlatformAdmin ||
      actor.workspaces.some((w) => w.id === workspaceId);
    if (!hasAccess) {
      return err({
        type: "FORBIDDEN",
        message: "You do not have access to this workspace",
      });
    }
    const wsRes = await this.repo.findById(workspaceId);
    if (!wsRes.ok) return wsRes;
    if (!wsRes.data) {
      return err({ type: "NOT_FOUND", message: "Workspace not found" });
    }
    if (!actor.isPlatformAdmin && wsRes.data.status === "suspended") {
      return err({
        type: "WORKSPACE_SUSPENDED",
        message: "This workspace is currently suspended",
      } as const);
    }
    const switchRes = await this.repo.switchActiveSession(
      actor.sessionId,
      workspaceId,
    );
    if (!switchRes.ok) return switchRes;
    return ok({ workspaceId });
  }
}
