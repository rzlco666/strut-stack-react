import {
  CreateRoleInputSchema,
  SimulateRbacInputSchema,
  UpdateRoleInputSchema,
  UpdateRolePermissionsInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { RbacService } from "../application/rbac.service";

export function createRbacRoutes(service: RbacService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("rbac:read"), async (c) => {
    return c.json(await service.list());
  });

  app.post(
    "/roles",
    requirePermission("rbac:manage"),
    validate("json", CreateRoleInputSchema),
    async (c) => {
      return c.json(
        await service.createRole(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.post("/roles/:id/clone", requirePermission("rbac:manage"), async (c) => {
    return c.json(
      await service.cloneRole(c.get("authUser"), c.req.param("id")),
      201,
    );
  });

  app.patch(
    "/roles/:id",
    requirePermission("rbac:manage"),
    validate("json", UpdateRoleInputSchema),
    async (c) => {
      return c.json(
        await service.updateRole(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      );
    },
  );

  app.put(
    "/roles/:id/permissions",
    requirePermission("rbac:manage"),
    validate("json", UpdateRolePermissionsInputSchema),
    async (c) => {
      return c.json(
        await service.updateRolePermissions(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json").permissions,
        ),
      );
    },
  );

  app.delete("/roles/:id", requirePermission("rbac:manage"), async (c) => {
    await service.deleteRole(c.get("authUser"), c.req.param("id"));
    return c.json({ success: true });
  });

  app.post(
    "/simulate",
    requirePermission("rbac:read"),
    validate("json", SimulateRbacInputSchema),
    async (c) => {
      return c.json(await service.simulate(c.req.valid("json")));
    },
  );

  return app;
}
