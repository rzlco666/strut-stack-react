import type { CreateApiKeyInput, UpdateAppSettingsInput } from "@strut/core";
import { AppError } from "../../../lib/errors";
import { actorHoldsAllPermissions } from "../../../lib/privilege-guard";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { SettingsRepository } from "../domain/settings.port";

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly audit: AuditLogger,
    private readonly rbacRepo: RbacRepository,
  ) {}

  get() {
    return this.repo.get();
  }

  async update(actor: AuthContextUser, input: UpdateAppSettingsInput) {
    if (input.defaultSignupRoleId !== undefined) {
      const role = await this.rbacRepo.findRole(input.defaultSignupRoleId);
      if (!role) {
        throw new AppError("VALIDATION_ERROR", "Invalid default role", 400);
      }
      if (
        role.slug === "super_admin" ||
        !actorHoldsAllPermissions(actor.permissions, role.permissions)
      ) {
        throw new AppError(
          "FORBIDDEN",
          "Cannot set default sign-up role above your permissions",
          403,
        );
      }
    }
    const updated = await this.repo.update(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.update",
      resource: "settings",
      targetId: "default",
      metadata: input as Record<string, unknown>,
    });
    return updated;
  }

  listApiKeys() {
    return this.repo.listApiKeys();
  }

  async createApiKey(actor: AuthContextUser, input: CreateApiKeyInput) {
    const created = await this.repo.createApiKey(input, actor.email);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.api_key.create",
      resource: "settings",
      targetId: created.key.id,
      metadata: { name: created.key.name },
    });
    return created;
  }

  async revokeApiKey(actor: AuthContextUser, id: string) {
    const ok = await this.repo.revokeApiKey(id);
    if (!ok) throw new AppError("NOT_FOUND", "API key not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "settings.api_key.revoke",
      resource: "settings",
      targetId: id,
      severity: "warning",
      metadata: { revoked: true },
    });
  }
}
