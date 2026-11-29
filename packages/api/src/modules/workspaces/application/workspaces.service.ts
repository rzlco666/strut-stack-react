import type { CreateWorkspaceInput, UpdateWorkspaceInput } from "@strut/core";
import { AppError } from "../../../lib/errors";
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
    const created = await this.repo.create(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "workspaces.create",
      resource: "workspaces",
      targetId: created.id,
      severity: "info",
      metadata: { after: input },
    });
    return created;
  }

  async update(
    actor: AuthContextUser,
    id: string,
    input: UpdateWorkspaceInput,
  ) {
    const updated = await this.repo.update(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "Workspace not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "workspaces.update",
      resource: "workspaces",
      targetId: id,
      severity: "info",
      metadata: { after: input },
    });
    return updated;
  }
}
