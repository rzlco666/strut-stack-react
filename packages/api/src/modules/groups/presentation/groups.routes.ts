import {
  CreateGroupInputSchema,
  SetGroupMembersInputSchema,
  SetGroupRolesInputSchema,
  UpdateGroupInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { GroupsService } from "../application/groups.service";

export function createGroupsRoutes(service: GroupsService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("groups:read"), async (c) => {
    return c.json(await service.list());
  });

  app.post(
    "/",
    requirePermission("groups:manage"),
    validate("json", CreateGroupInputSchema),
    async (c) => {
      return c.json(
        await service.create(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.patch(
    "/:id",
    requirePermission("groups:manage"),
    validate("json", UpdateGroupInputSchema),
    async (c) => {
      return c.json(
        await service.update(c.req.param("id"), c.req.valid("json")),
      );
    },
  );

  app.delete("/:id", requirePermission("groups:manage"), async (c) => {
    await service.remove(c.req.param("id"));
    return c.json({ success: true });
  });

  app.put(
    "/:id/members",
    requirePermission("groups:manage"),
    validate("json", SetGroupMembersInputSchema),
    async (c) => {
      return c.json(
        await service.setMembers(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").userIds,
        ),
      );
    },
  );

  app.put(
    "/:id/roles",
    requirePermission("groups:manage"),
    validate("json", SetGroupRolesInputSchema),
    async (c) => {
      return c.json(
        await service.setRoles(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").roleIds,
        ),
      );
    },
  );

  return app;
}
