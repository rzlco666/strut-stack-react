import {
  CreateApiKeyInputSchema,
  UpdateAppSettingsInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { SettingsService } from "../application/settings.service";

export function createSettingsRoutes(service: SettingsService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("settings:read"), async (c) => {
    return c.json(await service.get());
  });

  app.patch(
    "/",
    requirePermission("settings:manage"),
    validate("json", UpdateAppSettingsInputSchema),
    async (c) => {
      return c.json(
        await service.update(c.get("authUser"), c.req.valid("json")),
      );
    },
  );

  app.get("/api-keys", requirePermission("settings:read"), async (c) => {
    return c.json(await service.listApiKeys());
  });

  app.post(
    "/api-keys",
    requirePermission("settings:manage"),
    validate("json", CreateApiKeyInputSchema),
    async (c) => {
      return c.json(
        await service.createApiKey(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.delete(
    "/api-keys/:id",
    requirePermission("settings:manage"),
    async (c) => {
      await service.revokeApiKey(c.get("authUser"), c.req.param("id"));
      return c.json({ ok: true });
    },
  );

  return app;
}
