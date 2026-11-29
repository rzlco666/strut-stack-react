import {
  ChangePasswordInputSchema,
  UpdateNotificationPrefsInputSchema,
  UpdateProfileInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { createSimpleRateLimit } from "../../../lib/middleware";
import { validate } from "../../../lib/validate";
import type { ProfileService } from "../application/profile.service";

export function createProfileRoutes(service: ProfileService) {
  const app = new Hono<AuthEnv>();
  const passwordRateLimit = createSimpleRateLimit({
    windowMs: 60_000,
    max: 10,
    keyFn: (c) => c.get("authUser")?.id ?? "anon",
  });

  app.patch(
    "/",
    requirePermission("profile:manage"),
    validate("json", UpdateProfileInputSchema),
    async (c) => {
      return c.json(
        await service.updateProfile(c.get("authUser").id, c.req.valid("json")),
      );
    },
  );

  app.post(
    "/password",
    requirePermission("profile:manage"),
    passwordRateLimit,
    validate("json", ChangePasswordInputSchema),
    async (c) => {
      const { currentPassword, newPassword } = c.req.valid("json");
      const u = c.get("authUser");
      await service.changePassword(
        u.id,
        currentPassword,
        newPassword,
        u.sessionId,
      );
      return c.json({ success: true });
    },
  );

  app.get("/sessions", requirePermission("profile:manage"), async (c) => {
    const u = c.get("authUser");
    return c.json(await service.listSessions(u.id, u.sessionId));
  });

  app.delete(
    "/sessions/:id",
    requirePermission("profile:manage"),
    async (c) => {
      await service.revokeSession(c.get("authUser").id, c.req.param("id"));
      return c.json({ success: true });
    },
  );

  app.delete("/sessions", requirePermission("profile:manage"), async (c) => {
    const u = c.get("authUser");
    await service.revokeOtherSessions(u.id, u.sessionId);
    return c.json({ success: true });
  });

  app.get(
    "/notification-prefs",
    requirePermission("profile:manage"),
    async (c) => {
      return c.json(await service.getNotificationPrefs(c.get("authUser").id));
    },
  );

  app.patch(
    "/notification-prefs",
    requirePermission("profile:manage"),
    validate("json", UpdateNotificationPrefsInputSchema),
    async (c) => {
      return c.json(
        await service.updateNotificationPrefs(
          c.get("authUser").id,
          c.req.valid("json"),
        ),
      );
    },
  );

  return app;
}
