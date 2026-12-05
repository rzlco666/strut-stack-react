import {
  NotificationListQuerySchema,
  NotificationSnoozeInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { NotificationsService } from "../application/notifications.service";

export function createNotificationsRoutes(service: NotificationsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      const query = NotificationListQuerySchema.parse(c.req.query());
      const allowedWs = u.workspaces.map((w) => w.id);
      return respondResult(
        c,
        await service.listByUser(u.activeWorkspaceId, u.id, query, allowedWs),
      );
    })
    .post("/:id/read", requirePermission("notifications:read"), async (c) => {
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
    .post("/:id/unread", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      const res = await service.markUnread(
        u.activeWorkspaceId,
        u.id,
        c.req.param("id"),
      );
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .post(
      "/:id/archive",
      requirePermission("notifications:read"),
      async (c) => {
        const u = c.get("authUser");
        const res = await service.archive(
          u.activeWorkspaceId,
          u.id,
          c.req.param("id"),
        );
        return respondResult(
          c,
          res.ok ? { ok: true, data: { success: true } } : res,
        );
      },
    )
    .post(
      "/:id/snooze",
      requirePermission("notifications:read"),
      validate("json", NotificationSnoozeInputSchema),
      async (c) => {
        const u = c.get("authUser");
        const { preset } = c.req.valid("json");
        const res = await service.snooze(
          u.activeWorkspaceId,
          u.id,
          c.req.param("id"),
          preset,
        );
        return respondResult(
          c,
          res.ok ? { ok: true, data: { success: true } } : res,
        );
      },
    )
    .post("/read-all", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      const res = await service.markAllRead(u.activeWorkspaceId, u.id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .delete("/read", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      const res = await service.clearRead(u.activeWorkspaceId, u.id);
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    })
    .delete("/:id", requirePermission("notifications:read"), async (c) => {
      const u = c.get("authUser");
      const res = await service.remove(
        u.activeWorkspaceId,
        u.id,
        c.req.param("id"),
      );
      return respondResult(
        c,
        res.ok ? { ok: true, data: { success: true } } : res,
      );
    });
}
