import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { NotificationsService } from "../application/notifications.service";

export function createNotificationsRoutes(service: NotificationsService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("notifications:read"), async (c) => {
    const items = await service.listByUser(c.get("authUser").id);
    return c.json(items);
  });

  app.post(
    "/:id/read",
    requirePermission("notifications:manage"),
    async (c) => {
      await service.markRead(c.get("authUser").id, c.req.param("id"));
      return c.json({ success: true });
    },
  );

  app.post(
    "/read-all",
    requirePermission("notifications:manage"),
    async (c) => {
      await service.markAllRead(c.get("authUser").id);
      return c.json({ success: true });
    },
  );

  app.delete("/read", requirePermission("notifications:manage"), async (c) => {
    const uid = c.get("authUser").id;
    const all = await service.listByUser(uid);
    const readIds = new Set(all.filter((n) => n.readAt).map((n) => n.id));
    if (readIds.size > 0) {
      await service.clearRead?.(uid);
    }
    return c.json({ success: true });
  });

  return app;
}
