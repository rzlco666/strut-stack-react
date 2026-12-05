import {
  PersonalNavOverrideSchema,
  WorkspaceNavConfigSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { NavigationService } from "../application/navigation.service";

export function createNavigationRoutes(service: NavigationService) {
  return new Hono<AuthEnv>()
    .get("/", async (c) => {
      const user = c.get("authUser");
      return respondResult(
        c,
        await service.getBundle(user.activeWorkspaceId, user.id),
      );
    })
    .put(
      "/workspace",
      requirePermission("settings:manage"),
      validate("json", WorkspaceNavConfigSchema),
      async (c) =>
        respondResult(
          c,
          await service.saveWorkspace(c.get("authUser"), c.req.valid("json")),
        ),
    )
    .delete("/workspace", requirePermission("settings:manage"), async (c) =>
      respondResult(c, await service.resetWorkspace(c.get("authUser"))),
    )
    .put(
      "/personal",
      validate("json", PersonalNavOverrideSchema),
      async (c) => {
        const user = c.get("authUser");
        return respondResult(
          c,
          await service.savePersonal(
            user.activeWorkspaceId,
            user.id,
            c.req.valid("json"),
          ),
        );
      },
    )
    .delete("/personal", async (c) => {
      const user = c.get("authUser");
      return respondResult(
        c,
        await service.resetPersonal(user.activeWorkspaceId, user.id),
      );
    });
}
