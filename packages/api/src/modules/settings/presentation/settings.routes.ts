import {
  CreateApiKeyInputSchema,
  UpdateAppSettingsInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { SettingsService } from "../application/settings.service";

export function createSettingsRoutes(service: SettingsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("settings:read"), async (c) =>
      respondResult(c, await service.get(c.get("authUser").activeWorkspaceId)),
    )
    .patch(
      "/",
      requirePermission("settings:manage"),
      validate("json", UpdateAppSettingsInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.update(c.get("authUser"), c.req.valid("json")),
        ),
    )
    .get("/api-keys", requirePermission("settings:read"), async (c) =>
      respondResult(
        c,
        await service.listApiKeys(c.get("authUser").activeWorkspaceId),
      ),
    )
    .post(
      "/api-keys",
      requirePermission("settings:manage"),
      validate("json", CreateApiKeyInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.createApiKey(c.get("authUser"), c.req.valid("json")),
          201,
        ),
    )
    .delete("/api-keys/:id", requirePermission("settings:manage"), async (c) =>
      respondResult(
        c,
        await service.revokeApiKey(c.get("authUser"), c.req.param("id")),
      ),
    );
}
