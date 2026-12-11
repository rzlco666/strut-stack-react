import {
  UpdatePersonalNavOverrideSchema,
  UpdateWorkspaceNavConfigSchema,
} from "@strut/core/schemas";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  validate,
} from "../../../lib/respond";
import type { NavigationService } from "../application/navigation.service";

export function createNavigationRoutes(service: NavigationService) {
  return new Hono<AuthEnv>()
    .get("/", async (c) => {
      const u = actor(c);
      return respondResult(
        c,
        await service.getBundle(u.activeWorkspaceId, u.id),
      );
    })
    .put(
      "/workspace",
      requirePermission("settings:manage"),
      validate("json", UpdateWorkspaceNavConfigSchema),
      async (c) =>
        respondResult(
          c,
          await service.saveWorkspace(actor(c), c.req.valid("json")),
        ),
    )
    .delete("/workspace", requirePermission("settings:manage"), async (c) =>
      respondVoidResult(c, await service.resetWorkspace(actor(c))),
    )
    .put(
      "/personal",
      validate("json", UpdatePersonalNavOverrideSchema),
      async (c) => {
        const u = actor(c);
        return respondResult(
          c,
          await service.savePersonal(
            u.activeWorkspaceId,
            u.id,
            c.req.valid("json"),
          ),
        );
      },
    )
    .delete("/personal", async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.resetPersonal(u.activeWorkspaceId, u.id),
      );
    });
}
