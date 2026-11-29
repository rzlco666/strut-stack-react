import {
  CreateApiKeyInputSchema,
  UpdateAppSettingsInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { AppError } from "../../../lib/errors";
import { actorHoldsAllPermissions } from "../../../lib/privilege-guard";
import { validate } from "../../../lib/validate";
import type { AuditLogger } from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/infrastructure/rbac.memory";
import type { SettingsRepository } from "../infrastructure/settings.repo";

export function createSettingsRoutes(
  repo: SettingsRepository,
  audit: AuditLogger,
  rbacRepo: RbacRepository,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("settings:read"), async (c) => {
    return c.json(await repo.get());
  });

  app.patch(
    "/",
    requirePermission("settings:manage"),
    validate("json", UpdateAppSettingsInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
      if (input.defaultSignupRoleId !== undefined) {
        const role = await rbacRepo.findRole(input.defaultSignupRoleId);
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
      const updated = await repo.update(input);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "settings.update",
        resource: "settings",
        targetId: "default",
        metadata: input as Record<string, unknown>,
      });
      return c.json(updated);
    },
  );

  app.get("/api-keys", requirePermission("settings:read"), async (c) => {
    return c.json(await repo.listApiKeys());
  });

  app.post(
    "/api-keys",
    requirePermission("settings:manage"),
    validate("json", CreateApiKeyInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const created = await repo.createApiKey(c.req.valid("json"), actor.email);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "settings.api_key.create",
        resource: "settings",
        targetId: created.key.id,
        metadata: { name: created.key.name },
      });
      return c.json(created, 201);
    },
  );

  app.delete(
    "/api-keys/:id",
    requirePermission("settings:manage"),
    async (c) => {
      const actor = c.get("authUser");
      const id = c.req.param("id");
      await repo.revokeApiKey(id);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "settings.api_key.revoke",
        resource: "settings",
        targetId: id,
        severity: "warning",
        metadata: { revoked: true },
      });
      return c.json({ ok: true });
    },
  );

  return app;
}
