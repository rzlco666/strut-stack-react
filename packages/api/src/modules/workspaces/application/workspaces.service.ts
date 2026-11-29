import {
  type CreateWorkspaceInput,
  err,
  ok,
  type Result,
  type UpdateWorkspaceInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { WorkspacesRepository } from "../domain/workspaces.port";

export class WorkspacesService {
  constructor(
    private readonly repo: WorkspacesRepository,
    private readonly audit: AuditLogger,
  ) {}

  list() {
    return this.repo.list();
  }

  async create(actor: AuthContextUser, input: CreateWorkspaceInput) {
    const res = await this.repo.create(input);
    if (!res.ok) return res;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "workspaces.create",
      resource: "workspaces",
      targetId: res.data.id,
      severity: "info",
      metadata: { after: input },
    });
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
    const res = await this.repo.update(id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Workspace not found" });
    }
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "workspaces.update",
      resource: "workspaces",
      targetId: id,
      severity: "info",
      metadata: { after: input },
    });
    return ok(res.data);
  }
}
