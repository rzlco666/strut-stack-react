import { zValidator } from "@hono/zod-validator";
import {
  ChangePasswordInputSchema,
  UpdateProfileInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { ProfileRepository } from "../infrastructure/profile.memory";

export function createProfileRoutes(repo: ProfileRepository) {
  const app = new Hono<AuthEnv>();

  app.patch(
    "/",
    requirePermission("profile:manage"),
    zValidator("json", UpdateProfileInputSchema),
    async (c) => {
      return c.json(
        await repo.updateName(c.get("authUser").id, c.req.valid("json").name),
      );
    },
  );

  app.post(
    "/password",
    requirePermission("profile:manage"),
    zValidator("json", ChangePasswordInputSchema),
    async (c) => {
      const { currentPassword, newPassword } = c.req.valid("json");
      await repo.changePassword(
        c.get("authUser").id,
        currentPassword,
        newPassword,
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

  return app;
}
