import {
  CreateApiKeyInputSchema,
  UpdateAppSettingsInputSchema,
} from "@strut/core/schemas";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  tenant,
  validate,
} from "../../../lib/respond";
import type { SettingsService } from "../application/settings.service";

export function createSettingsRoutes(service: SettingsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("settings:read"), async (c) =>
      respondResult(c, await service.get(tenant(c))),
    )
    .patch(
      "/",
      requirePermission("settings:manage"),
      validate("json", UpdateAppSettingsInputSchema),
      async (c) =>
        respondResult(c, await service.update(actor(c), c.req.valid("json"))),
    )
    .get("/api-keys", requirePermission("settings:read"), async (c) =>
      respondResult(c, await service.listApiKeys(tenant(c))),
    )
    .post(
      "/api-keys",
      requirePermission("settings:manage"),
      validate("json", CreateApiKeyInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.createApiKey(actor(c), c.req.valid("json")),
          201,
        ),
    )
    .delete("/api-keys/:id", requirePermission("settings:manage"), async (c) =>
      respondVoidResult(
        c,
        await service.revokeApiKey(actor(c), c.req.param("id")),
      ),
    );
}
