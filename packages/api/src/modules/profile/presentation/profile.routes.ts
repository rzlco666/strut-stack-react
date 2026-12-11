import {
  ChangePasswordInputSchema,
  UpdateNotificationPrefsInputSchema,
  UpdateProfileInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { createSimpleRateLimit } from "../../../lib/middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  validate,
} from "../../../lib/respond";
import type { ProfileService } from "../application/profile.service";

export function createProfileRoutes(service: ProfileService) {
  const passwordRateLimit = createSimpleRateLimit({
    windowMs: 60_000,
    max: 10,
    keyFn: (c) => c.get("authUser")?.id ?? "anon",
  });

  return new Hono<AuthEnv>()
    .patch(
      "/",
      requirePermission("profile:manage"),
      validate("json", UpdateProfileInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.updateProfile(actor(c).id, c.req.valid("json")),
        ),
    )
    .post(
      "/password",
      requirePermission("profile:manage"),
      passwordRateLimit,
      validate("json", ChangePasswordInputSchema),
      async (c) => {
        const { currentPassword, newPassword } = c.req.valid("json");
        const u = actor(c);
        const res = await service.changePassword(
          u.activeWorkspaceId,
          u.id,
          currentPassword,
          newPassword,
          u.sessionId,
        );
        return respondVoidResult(c, res);
      },
    )
    .get("/sessions", requirePermission("profile:manage"), async (c) => {
      const u = actor(c);
      return respondResult(c, await service.listSessions(u.id, u.sessionId));
    })
    .delete("/sessions/:id", requirePermission("profile:manage"), async (c) => {
      const res = await service.revokeSession(actor(c).id, c.req.param("id"));
      return respondVoidResult(c, res);
    })
    .delete("/sessions", requirePermission("profile:manage"), async (c) => {
      const u = actor(c);
      const res = await service.revokeOtherSessions(u.id, u.sessionId);
      return respondVoidResult(c, res);
    })
    .get(
      "/notification-prefs",
      requirePermission("profile:manage"),
      async (c) =>
        respondResult(c, await service.getNotificationPrefs(actor(c).id)),
    )
    .patch(
      "/notification-prefs",
      requirePermission("profile:manage"),
      validate("json", UpdateNotificationPrefsInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.updateNotificationPrefs(
            actor(c).id,
            c.req.valid("json"),
          ),
        ),
    );
}
