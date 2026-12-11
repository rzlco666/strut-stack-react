import {
  NotificationListQuerySchema,
  NotificationSnoozeInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  validate,
} from "../../../lib/respond";
import type { NotificationsService } from "../application/notifications.service";

export function createNotificationsRoutes(service: NotificationsService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("notifications:read"),
      validate("query", NotificationListQuerySchema),
      async (c) => {
        const u = actor(c);
        return respondResult(
          c,
          await service.listByUser(
            u.activeWorkspaceId,
            u.id,
            c.req.valid("query"),
            u.workspaces.map((w) => w.id),
          ),
        );
      },
    )
    .post("/:id/read", requirePermission("notifications:read"), async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.markRead(u.activeWorkspaceId, u.id, c.req.param("id")),
      );
    })
    .post("/:id/unread", requirePermission("notifications:read"), async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.markUnread(u.activeWorkspaceId, u.id, c.req.param("id")),
      );
    })
    .post(
      "/:id/archive",
      requirePermission("notifications:read"),
      async (c) => {
        const u = actor(c);
        return respondVoidResult(
          c,
          await service.archive(u.activeWorkspaceId, u.id, c.req.param("id")),
        );
      },
    )
    .post(
      "/:id/snooze",
      requirePermission("notifications:read"),
      validate("json", NotificationSnoozeInputSchema),
      async (c) => {
        const u = actor(c);
        return respondVoidResult(
          c,
          await service.snooze(
            u.activeWorkspaceId,
            u.id,
            c.req.param("id"),
            c.req.valid("json").preset,
          ),
        );
      },
    )
    .post("/read-all", requirePermission("notifications:read"), async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.markAllRead(u.activeWorkspaceId, u.id),
      );
    })
    .delete("/read", requirePermission("notifications:read"), async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.clearRead(u.activeWorkspaceId, u.id),
      );
    })
    .delete("/:id", requirePermission("notifications:read"), async (c) => {
      const u = actor(c);
      return respondVoidResult(
        c,
        await service.remove(u.activeWorkspaceId, u.id, c.req.param("id")),
      );
    });
}
