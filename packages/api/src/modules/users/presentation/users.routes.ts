import { zValidator } from "@hono/zod-validator";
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
import type { UsersService } from "../application/users.service";

export function createUsersRoutes(service: UsersService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("users:read"), async (c) => {
    const query = UsersQuerySchema.parse(c.req.query());
    return c.json(await service.list(query));
  });

  app.post(
    "/",
    requirePermission("users:manage"),
    zValidator("json", CreateUserInputSchema),
    async (c) => {
      return c.json(
        await service.create(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.post(
    "/bulk-status",
    requirePermission("users:manage"),
    zValidator("json", BulkUserStatusInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const { ids, status } = c.req.valid("json");
      let affected = 0;
      for (const id of ids) {
        await service.setStatus(actor, id, status);
        affected += 1;
      }
      return c.json({ affected });
    },
  );

  app.patch(
    "/:id",
    requirePermission("users:manage"),
    zValidator("json", UpdateUserInputSchema),
    async (c) => {
      return c.json(
        await service.update(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      );
    },
  );

  app.patch(
    "/:id/status",
    requirePermission("users:manage"),
    zValidator("json", UpdateUserStatusInputSchema),
    async (c) => {
      return c.json(
        await service.setStatus(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").status,
        ),
      );
    },
  );

  app.put(
    "/:id/roles",
    requirePermission("users:manage"),
    zValidator("json", AssignUserRolesInputSchema),
    async (c) => {
      return c.json(
        await service.assignRoles(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").roleIds,
        ),
      );
    },
  );

  app.put(
    "/:id/groups",
    requirePermission("users:manage"),
    zValidator("json", AssignUserGroupsInputSchema),
    async (c) => {
      return c.json(
        await service.assignGroups(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").groupIds,
        ),
      );
    },
  );

  app.post(
    "/:id/reset-password",
    requirePermission("users:manage"),
    zValidator("json", ResetUserPasswordInputSchema),
    async (c) => {
      await service.resetPassword(
        c.get("authUser"),
        c.req.param("id"),
        c.req.valid("json").newPassword,
      );
      return c.json({ success: true });
    },
  );

  return app;
}
