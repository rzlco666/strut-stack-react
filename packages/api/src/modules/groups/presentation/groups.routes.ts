import {
  CreateGroupInputSchema,
  SetGroupMembersInputSchema,
  SetGroupRolesInputSchema,
  UpdateGroupInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  tenant,
  validate,
} from "../../../lib/respond";
import type { GroupsService } from "../application/groups.service";

export function createGroupsRoutes(service: GroupsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("groups:read"), async (c) => {
      return respondResult(c, await service.list(tenant(c)));
    })
    .post(
      "/",
      requirePermission("groups:manage"),
      validate("json", CreateGroupInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.create(actor(c), c.req.valid("json")),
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
            tenant(c),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        );
      },
    )
    .delete("/:id", requirePermission("groups:manage"), async (c) => {
      return respondVoidResult(
        c,
        await service.remove(actor(c), c.req.param("id")),
      );
    })
    .put(
      "/:id/members",
      requirePermission("groups:manage"),
      validate("json", SetGroupMembersInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.setMembers(
            actor(c),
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
            actor(c),
            c.req.param("id"),
            c.req.valid("json").roleIds,
          ),
        );
      },
    );
}
