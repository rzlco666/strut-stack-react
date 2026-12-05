import type {
  NavigationBundle,
  PersonalNavOverride,
  Result,
  WorkspaceNavConfig,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { NavigationRepository } from "../domain/navigation.port";

export class NavigationService {
  constructor(
    private readonly repo: NavigationRepository,
    private readonly audit: AuditLogger,
  ) {}

  getBundle(
    workspaceId: string,
    userId: string,
  ): Promise<Result<NavigationBundle, DomainError>> {
    return this.repo.getBundle(workspaceId, userId);
  }

  async saveWorkspace(
    actor: AuthContextUser,
    config: WorkspaceNavConfig,
  ): Promise<Result<WorkspaceNavConfig, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.saveWorkspace(wsId, actor.id, config);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "navigation.workspace.update",
      resource: "navigation",
      targetId: wsId,
      metadata: {
        sectionCount: config.sections.length,
        version: config.version,
      },
    });
    return res;
  }

  async resetWorkspace(
    actor: AuthContextUser,
  ): Promise<Result<{ ok: true }, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.resetWorkspace(wsId);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "navigation.workspace.reset",
      resource: "navigation",
      targetId: wsId,
      metadata: null,
    });
    return { ok: true, data: { ok: true } };
  }

  savePersonal(
    workspaceId: string,
    userId: string,
    override: PersonalNavOverride,
  ): Promise<Result<PersonalNavOverride, DomainError>> {
    return this.repo.savePersonal(workspaceId, userId, override);
  }

  async resetPersonal(
    workspaceId: string,
    userId: string,
  ): Promise<Result<{ ok: true }, DomainError>> {
    const res = await this.repo.resetPersonal(workspaceId, userId);
    if (!res.ok) return res;
    return { ok: true, data: { ok: true } };
  }
}
