import {
  ChangePasswordInputSchema,
  UpdateNotificationPrefsInputSchema,
  UpdateProfileInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { createSimpleRateLimit } from "../../../lib/middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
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
          await service.updateProfile(
            c.get("authUser").id,
            c.req.valid("json"),
          ),
        ),
    )
    .post(
      "/password",
      requirePermission("profile:manage"),
      passwordRateLimit,
      validate("json", ChangePasswordInputSchema),
      async (c) => {
        const { currentPassword, newPassword } = c.req.valid("json");
        const u = c.get("authUser");
        const res = await service.changePassword(
          u.id,
          currentPassword,
          newPassword,
          u.sessionId,
        );
        return respondResult(
          c,
          res.ok ? { ok: true, data: { success: true } } : res,
        );
      },
    )
    .get("/sessions", requirePermission("profile:manage"), async (c) => {
      const u = c.get("authUser");
      return respondResult(c, await service.listSessions(u.id, u.sessionId));
    })
    .delete("/sessions/:id", requirePermission("profile:manage"), async (c) => {
      const res = await service.revokeSession(
        c.get("authUser").id,
        c.req.param("id"),
      );
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .delete("/sessions", requirePermission("profile:manage"), async (c) => {
      const u = c.get("authUser");
      const res = await service.revokeOtherSessions(u.id, u.sessionId);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .get(
      "/notification-prefs",
      requirePermission("profile:manage"),
      async (c) =>
        respondResult(
          c,
          await service.getNotificationPrefs(c.get("authUser").id),
        ),
    )
    .patch(
      "/notification-prefs",
      requirePermission("profile:manage"),
      validate("json", UpdateNotificationPrefsInputSchema),
      async (c) =>
        respondResult(
          c,
          await service.updateNotificationPrefs(
            c.get("authUser").id,
            c.req.valid("json"),
          ),
        ),
    );
}
