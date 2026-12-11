import {
  AssignUserGroupsInputSchema,
  AssignUserRolesInputSchema,
  BulkUserStatusInputSchema,
  CreateUserInputSchema,
  ResetUserPasswordInputSchema,
  UpdateUserInputSchema,
  UpdateUserStatusInputSchema,
  UsersQuerySchema,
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
import type { UsersService } from "../application/users.service";

export function createUsersRoutes(service: UsersService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("users:read"),
      validate("query", UsersQuerySchema),
      async (c) => {
        return respondResult(
          c,
          await service.list(tenant(c), c.req.valid("query")),
        );
      },
    )
    .post(
      "/",
      requirePermission("users:manage"),
      validate("json", CreateUserInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.create(actor(c), c.req.valid("json")),
          201,
        );
      },
    )
    .post(
      "/bulk-status",
      requirePermission("users:manage"),
      validate("json", BulkUserStatusInputSchema),
      async (c) => {
        const { ids, status } = c.req.valid("json");
        return respondResult(
          c,
          await service.bulkSetStatus(actor(c), ids, status),
        );
      },
    )
    .patch(
      "/:id",
      requirePermission("users:manage"),
      validate("json", UpdateUserInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.update(
            actor(c),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        );
      },
    )
    .patch(
      "/:id/status",
      requirePermission("users:manage"),
      validate("json", UpdateUserStatusInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.setStatus(
            actor(c),
            c.req.param("id"),
            c.req.valid("json").status,
          ),
        );
      },
    )
    .put(
      "/:id/roles",
      requirePermission("users:manage"),
      validate("json", AssignUserRolesInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.assignRoles(
            actor(c),
            c.req.param("id"),
            c.req.valid("json").roleIds,
          ),
        );
      },
    )
    .put(
      "/:id/groups",
      requirePermission("users:manage"),
      validate("json", AssignUserGroupsInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.assignGroups(
            actor(c),
            c.req.param("id"),
            c.req.valid("json").groupIds,
          ),
        );
      },
    )
    .post(
      "/:id/reset-password",
      requirePermission("users:manage"),
      validate("json", ResetUserPasswordInputSchema),
      async (c) => {
        const res = await service.resetPassword(
          actor(c),
          c.req.param("id"),
          c.req.valid("json").newPassword,
        );
        return respondVoidResult(c, res);
      },
    )
    .delete("/:id", requirePermission("users:manage"), async (c) => {
      return respondVoidResult(
        c,
        await service.removeMembership(actor(c), c.req.param("id")),
      );
    });
}
