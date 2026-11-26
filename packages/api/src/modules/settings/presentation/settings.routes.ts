import { zValidator } from "@hono/zod-validator";
import { UpdateAppSettingsInputSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { AuditLogger } from "../../../shared/ports";
import type { SettingsRepository } from "../infrastructure/settings.repo";

export function createSettingsRoutes(
  repo: SettingsRepository,
  audit: AuditLogger,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("settings:read"), async (c) => {
    return c.json(await repo.get());
  });

  app.patch(
    "/",
    requirePermission("settings:manage"),
    zValidator("json", UpdateAppSettingsInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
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

  return app;
}
