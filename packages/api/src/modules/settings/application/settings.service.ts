import {
  type AppSettings,
  type CreateApiKeyInput,
  err,
  ok,
  type Result,
  type UpdateAppSettingsInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import type { DomainError } from "../../../lib/domain-error";
import {
  actorHoldsAllPermissions,
  checkCanGrantPermissions,
  isTenantAdminSlug,
} from "../../../lib/privilege-guard";
import { clampWorkspaceMemberSessions } from "../../../lib/workspace-security-policy";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import { logActorAudit } from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { WorkspacesRepository } from "../../workspaces/domain/workspaces.port";
import type { SettingsRepository } from "../domain/settings.port";

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly audit: AuditLogger,
    private readonly rbacRepo: RbacRepository,
    private readonly workspacesRepo: WorkspacesRepository,
    private readonly db: StrutDb,
  ) {}

  get(workspaceId: string) {
    return this.repo.get(workspaceId);
  }

  private async validateSignupPolicyUpdate(
    wsId: string,
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings | undefined, DomainError>> {
    const touchesSignupPolicy =
      input.allowPublicSignUp !== undefined ||
      input.defaultSignupRoleId !== undefined;
    if (!touchesSignupPolicy) return ok(undefined);
    const curRes = await this.repo.get(wsId);
    if (!curRes.ok) return curRes;
    const knownCurrent = curRes.data;
    const nextAllow = input.allowPublicSignUp ?? knownCurrent.allowPublicSignUp;
    const nextRoleId = (
      input.defaultSignupRoleId ?? knownCurrent.defaultSignupRoleId
    ).trim();
    if (
      input.allowPublicSignUp === true &&
      (input.maintenanceMode ?? knownCurrent.maintenanceMode)
    ) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Disable maintenance mode before enabling public sign-up",
        fieldErrors: {
          allowPublicSignUp: [
            "Unavailable while workspace is in maintenance mode",
          ],
        },
      });
    }
    if (nextAllow && nextRoleId === "") {
      return err({
        type: "VALIDATION_ERROR",
        message: "Set a default sign-up role before enabling public sign-up",
        fieldErrors: {
          defaultSignupRoleId: ["Required when public sign-up is enabled"],
        },
      });
    }
    return ok(knownCurrent);
  }

  async update(
    actor: AuthContextUser,
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const policyRes = await this.validateSignupPolicyUpdate(wsId, input);
    if (!policyRes.ok) return policyRes;
    const knownCurrent = policyRes.data;
    if (
      input.defaultSignupRoleId !== undefined &&
      input.defaultSignupRoleId.trim() !== ""
    ) {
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
        isTenantAdminSlug(role.slug) ||
        !actorHoldsAllPermissions(actor.permissions, role.permissions)
      ) {
        return err({
          type: "FORBIDDEN",
          message: "Cannot set default sign-up role above your permissions",
        });
      }
    }
    const res = await this.repo.update(wsId, input, knownCurrent);
    if (!res.ok) return res;
    const bumpRes = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpRes.ok) return bumpRes;
    if (input.sessionTtlHours !== undefined) {
      await clampWorkspaceMemberSessions(this.db, wsId);
    }
    await logActorAudit(this.audit, actor, {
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
    await logActorAudit(this.audit, actor, {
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
  ): Promise<Result<void, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.revokeApiKey(wsId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "API key not found" });
    }
    await logActorAudit(this.audit, actor, {
      action: "settings.api_key.revoke",
      resource: "settings",
      targetId: id,
      severity: "warning",
      metadata: { revoked: true },
    });
    return ok(undefined);
  }
}
