import {
  CreateGroupInputSchema,
  ok,
  SetGroupMembersInputSchema,
  SetGroupRolesInputSchema,
  UpdateGroupInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { GroupsService } from "../application/groups.service";

export function createGroupsRoutes(service: GroupsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("groups:read"), async (c) => {
      return respondResult(
        c,
        await service.list(c.get("authUser").activeWorkspaceId),
      );
    })
    .post(
      "/",
      requirePermission("groups:manage"),
      validate("json", CreateGroupInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.create(c.get("authUser"), c.req.valid("json")),
          201,
        );
      },
    )
    .patch(
      "/:id",
      requirePermission("groups:manage"),
      validate("json", UpdateGroupInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.update(
            c.get("authUser").activeWorkspaceId,
            c.req.param("id"),
            c.req.valid("json"),
          ),
        );
      },
    )
    .delete("/:id", requirePermission("groups:manage"), async (c) => {
      const res = await service.remove(c.get("authUser"), c.req.param("id"));
      if (!res.ok) return respondResult(c, res);
      return respondResult(c, ok({ success: true }));
    })
    .put(
      "/:id/members",
      requirePermission("groups:manage"),
      validate("json", SetGroupMembersInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.setMembers(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json").userIds,
          ),
        );
      },
    )
    .put(
      "/:id/roles",
      requirePermission("groups:manage"),
      validate("json", SetGroupRolesInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.setRoles(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json").roleIds,
          ),
        );
      },
    );
}
