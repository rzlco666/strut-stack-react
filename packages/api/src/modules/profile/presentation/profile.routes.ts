import {
  ChangePasswordInputSchema,
  UpdateNotificationPrefsInputSchema,
  UpdateProfileInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { createSimpleRateLimit } from "../../../lib/middleware";
import { validate } from "../../../lib/validate";
import type { ProfileRepository } from "../infrastructure/profile.memory";

export function createProfileRoutes(repo: ProfileRepository) {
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
      const body = c.req.valid("json");
      return c.json(
        await repo.updateName(c.get("authUser").id, body.name, {
          department: body.department,
          jobTitle: body.jobTitle,
        }),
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
      await repo.changePassword(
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
    return c.json(await repo.listSessions(u.id, u.sessionId));
  });

  app.delete(
    "/sessions/:id",
    requirePermission("profile:manage"),
    async (c) => {
      await repo.revokeSession(c.get("authUser").id, c.req.param("id"));
      return c.json({ success: true });
    },
  );

  app.delete("/sessions", requirePermission("profile:manage"), async (c) => {
    const u = c.get("authUser");
    await repo.revokeOtherSessions(u.id, u.sessionId);
    return c.json({ success: true });
  });

  app.get(
    "/notification-prefs",
    requirePermission("profile:manage"),
    async (c) => {
      return c.json(await repo.getNotificationPrefs(c.get("authUser").id));
    },
  );

  app.patch(
    "/notification-prefs",
    requirePermission("profile:manage"),
    validate("json", UpdateNotificationPrefsInputSchema),
    async (c) => {
      return c.json(
        await repo.updateNotificationPrefs(
          c.get("authUser").id,
          c.req.valid("json"),
        ),
      );
    },
  );

  return app;
}
