import {
  CreateRoleInputSchema,
  ok,
  SimulateRbacInputSchema,
  UpdateRoleInputSchema,
  UpdateRolePermissionsInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { RbacService } from "../application/rbac.service";

export function createRbacRoutes(service: RbacService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("rbac:read"), async (c) => {
      return respondResult(
        c,
        await service.list(c.get("authUser").activeWorkspaceId),
      );
    })
    .post(
      "/roles",
      requirePermission("rbac:manage"),
      validate("json", CreateRoleInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.createRole(c.get("authUser"), c.req.valid("json")),
          201,
        );
      },
    )
    .post("/roles/:id/clone", requirePermission("rbac:manage"), async (c) => {
      return respondResult(
        c,
        await service.cloneRole(c.get("authUser"), c.req.param("id")),
        201,
      );
    })
    .patch(
      "/roles/:id",
      requirePermission("rbac:manage"),
      validate("json", UpdateRoleInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.updateRole(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        );
      },
    )
    .put(
      "/roles/:id/permissions",
      requirePermission("rbac:manage"),
      validate("json", UpdateRolePermissionsInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.updateRolePermissions(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json").permissions,
          ),
        );
      },
    )
    .delete("/roles/:id", requirePermission("rbac:manage"), async (c) => {
      const res = await service.deleteRole(
        c.get("authUser"),
        c.req.param("id"),
      );
      if (!res.ok) return respondResult(c, res);
      return respondResult(c, ok({ success: true }));
    })
    .post(
      "/simulate",
      requirePermission("rbac:read"),
      validate("json", SimulateRbacInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.simulate(
            c.get("authUser").activeWorkspaceId,
            c.req.valid("json"),
          ),
        );
      },
    );
}
