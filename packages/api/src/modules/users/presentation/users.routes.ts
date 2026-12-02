import {
  AssignUserGroupsInputSchema,
  AssignUserRolesInputSchema,
  BulkUserStatusInputSchema,
  CreateUserInputSchema,
  ok,
  ResetUserPasswordInputSchema,
  UpdateUserInputSchema,
  UpdateUserStatusInputSchema,
  UsersQuerySchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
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
          await service.list(
            c.get("authUser").activeWorkspaceId,
            c.req.valid("query"),
          ),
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
          await service.create(c.get("authUser"), c.req.valid("json")),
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
          await service.bulkSetStatus(c.get("authUser"), ids, status),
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
            c.get("authUser"),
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
            c.get("authUser"),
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
            c.get("authUser"),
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
            c.get("authUser"),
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
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").newPassword,
        );
        if (!res.ok) return respondResult(c, res);
        return respondResult(c, ok({ success: true }));
      },
    )
    .delete("/:id", requirePermission("users:manage"), async (c) => {
      const res = await service.removeMembership(
        c.get("authUser"),
        c.req.param("id"),
      );
      if (!res.ok) return respondResult(c, res);
      return respondResult(c, ok({ success: true }));
    });
}
