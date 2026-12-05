import {
  type AppSettings,
  type CreateApiKeyInput,
  err,
  type Result,
  type UpdateAppSettingsInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import {
  actorHoldsAllPermissions,
  checkCanGrantPermissions,
} from "../../../lib/privilege-guard";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { SettingsRepository } from "../domain/settings.port";

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly audit: AuditLogger,
    private readonly rbacRepo: RbacRepository,
  ) {}

  get(workspaceId: string) {
    return this.repo.get(workspaceId);
  }

  async update(
    actor: AuthContextUser,
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    if (input.defaultSignupRoleId !== undefined) {
      const roleRes = await this.rbacRepo.findRole(
        wsId,
        input.defaultSignupRoleId,
      );
      if (!roleRes.ok) return roleRes;
      const role = roleRes.data;
      if (!role) {
        return err({
          type: "VALIDATION_ERROR",
          message: "Invalid default role",
        });
      }
      if (
        role.slug === "tenant_admin" ||
        role.slug === "super_admin" ||
        !actorHoldsAllPermissions(actor.permissions, role.permissions)
      ) {
        return err({
          type: "FORBIDDEN",
          message: "Cannot set default sign-up role above your permissions",
        });
      }
    }
    const res = await this.repo.update(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.update",
      resource: "settings",
      targetId: wsId,
      metadata: { ...input },
    });
    return res;
  }

  listApiKeys(workspaceId: string) {
    return this.repo.listApiKeys(workspaceId);
  }

  async createApiKey(actor: AuthContextUser, input: CreateApiKeyInput) {
    const wsId = actor.activeWorkspaceId;
    if (input.scopes.length > 0) {
      const permCheck = checkCanGrantPermissions(actor, input.scopes);
      if (!permCheck.ok) return permCheck;
    }
    const res = await this.repo.createApiKey(wsId, input, actor.email);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.api_key.create",
      resource: "settings",
      targetId: res.data.key.id,
      metadata: { name: res.data.key.name },
    });
    return res;
  }

  async revokeApiKey(
    actor: AuthContextUser,
    id: string,
  ): Promise<Result<{ ok: true }, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.revokeApiKey(wsId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "API key not found" });
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.api_key.revoke",
      resource: "settings",
      targetId: id,
      severity: "warning",
      metadata: { revoked: true },
    });
    return { ok: true, data: { ok: true } };
  }
}
