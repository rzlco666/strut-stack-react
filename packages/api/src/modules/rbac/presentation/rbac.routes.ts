import {
  CreateRoleInputSchema,
  SimulateRbacInputSchema,
  UpdateRoleInputSchema,
  UpdateRolePermissionsInputSchema,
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
import type { RbacService } from "../application/rbac.service";

export function createRbacRoutes(service: RbacService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("rbac:read"), async (c) => {
      return respondResult(c, await service.list(tenant(c)));
    })
    .post(
      "/roles",
      requirePermission("rbac:manage"),
      validate("json", CreateRoleInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.createRole(actor(c), c.req.valid("json")),
          201,
        );
      },
    )
    .post("/roles/:id/clone", requirePermission("rbac:manage"), async (c) => {
      return respondResult(
        c,
        await service.cloneRole(actor(c), c.req.param("id")),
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
            actor(c),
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
            actor(c),
            c.req.param("id"),
            c.req.valid("json").permissions,
          ),
        );
      },
    )
    .delete("/roles/:id", requirePermission("rbac:manage"), async (c) => {
      return respondVoidResult(
        c,
        await service.deleteRole(actor(c), c.req.param("id")),
      );
    })
    .post(
      "/simulate",
      requirePermission("rbac:read"),
      validate("json", SimulateRbacInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.simulate(tenant(c), c.req.valid("json")),
        );
      },
    );
}
