import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import type { NotificationsService } from "../application/notifications.service";

export function createNotificationsRoutes(service: NotificationsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("notifications:read"), async (c) => {
      return respondResult(c, await service.listByUser(c.get("authUser").id));
    })
    .post("/:id/read", requirePermission("notifications:manage"), async (c) => {
      const res = await service.markRead(
        c.get("authUser").id,
        c.req.param("id"),
      );
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .post("/read-all", requirePermission("notifications:manage"), async (c) => {
      const res = await service.markAllRead(c.get("authUser").id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .delete("/read", requirePermission("notifications:manage"), async (c) => {
      const res = await service.clearRead(c.get("authUser").id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    });
}
