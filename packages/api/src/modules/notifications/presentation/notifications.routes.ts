import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import type { NotificationsService } from "../application/notifications.service";

export function createNotificationsRoutes(service: NotificationsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      return respondResult(
        c,
        await service.listByUser(u.activeWorkspaceId, u.id),
      );
    })
    .post("/:id/read", requirePermission("notifications:manage"), async (c) => {
      const u = c.get("authUser");
      const res = await service.markRead(
        u.activeWorkspaceId,
        u.id,
        c.req.param("id"),
      );
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .post("/read-all", requirePermission("notifications:manage"), async (c) => {
      const u = c.get("authUser");
      const res = await service.markAllRead(u.activeWorkspaceId, u.id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .delete("/read", requirePermission("notifications:manage"), async (c) => {
      const u = c.get("authUser");
      const res = await service.clearRead(u.activeWorkspaceId, u.id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    });
}
