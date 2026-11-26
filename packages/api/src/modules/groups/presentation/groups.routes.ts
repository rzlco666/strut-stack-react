import { zValidator } from "@hono/zod-validator";
import {
  CreateGroupInputSchema,
  SetGroupMembersInputSchema,
  SetGroupRolesInputSchema,
  UpdateGroupInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { AppError } from "../../../lib/errors";
import type {
  AuditLogger,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { GroupsRepository } from "../infrastructure/groups.memory";

export function createGroupsRoutes(
  repo: GroupsRepository,
  audit: AuditLogger,
  notifications: NotificationDispatcher,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("groups:read"), async (c) => {
    return c.json(await repo.list());
  });

  app.post(
    "/",
    requirePermission("groups:manage"),
    zValidator("json", CreateGroupInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const created = await repo.create(c.req.valid("json"));
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "groups.create",
        resource: "groups",
        targetId: created.id,
        metadata: { name: created.name },
      });
      return c.json(created, 201);
    },
  );

  app.patch(
    "/:id",
    requirePermission("groups:manage"),
    zValidator("json", UpdateGroupInputSchema),
    async (c) => {
      const updated = await repo.update(c.req.param("id"), c.req.valid("json"));
      if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
      return c.json(updated);
    },
  );

  app.delete("/:id", requirePermission("groups:manage"), async (c) => {
    const ok = await repo.remove(c.req.param("id"));
    if (!ok) throw new AppError("NOT_FOUND", "Group not found", 404);
    return c.json({ success: true });
  });

  app.put(
    "/:id/members",
    requirePermission("groups:manage"),
    zValidator("json", SetGroupMembersInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const updated = await repo.setMembers(
        c.req.param("id"),
        c.req.valid("json").userIds,
      );
      if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "groups.setMembers",
        resource: "groups",
        targetId: updated.id,
        metadata: { memberIds: updated.memberIds },
      });
      return c.json(updated);
    },
  );

  app.put(
    "/:id/roles",
    requirePermission("groups:manage"),
    zValidator("json", SetGroupRolesInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const updated = await repo.setRoles(
        c.req.param("id"),
        c.req.valid("json").roleIds,
      );
      if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "groups.setRoles",
        resource: "groups",
        targetId: updated.id,
        metadata: { roleIds: updated.roleIds },
      });
      for (const uid of updated.memberIds) {
        await notifications.dispatch({
          userId: uid,
          titleKey: "notifications.groupRolesUpdated",
          bodyParams: { groupName: updated.name },
          type: "security",
        });
      }
      return c.json(updated);
    },
  );

  return app;
}
