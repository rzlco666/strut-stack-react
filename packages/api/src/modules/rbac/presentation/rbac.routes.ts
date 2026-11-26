import { zValidator } from "@hono/zod-validator";
import {
  CreateRoleInputSchema,
  UpdateRoleInputSchema,
  UpdateRolePermissionsInputSchema,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { AppError } from "../../../lib/errors";
import type { AuditLogger } from "../../../shared/ports";
import type { RbacRepository } from "../infrastructure/rbac.memory";

export function createRbacRoutes(repo: RbacRepository, audit: AuditLogger) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("rbac:read"), async (c) => {
    return c.json(await repo.list());
  });

  app.post(
    "/roles",
    requirePermission("rbac:manage"),
    zValidator("json", CreateRoleInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const created = await repo.createRole(c.req.valid("json"));
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "rbac.role.create",
        resource: "rbac",
        targetId: created.id,
        metadata: { slug: created.slug },
      });
      return c.json(created, 201);
    },
  );

  app.patch(
    "/roles/:id",
    requirePermission("rbac:manage"),
    zValidator("json", UpdateRoleInputSchema),
    async (c) => {
      const updated = await repo.updateRole(
        c.req.param("id"),
        c.req.valid("json"),
      );
      if (!updated) throw new AppError("NOT_FOUND", "Role not found", 404);
      return c.json(updated);
    },
  );

  app.put(
    "/roles/:id/permissions",
    requirePermission("rbac:manage"),
    zValidator("json", UpdateRolePermissionsInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const id = c.req.param("id");
      const role = await repo.findRole(id);
      if (!role) throw new AppError("NOT_FOUND", "Role not found", 404);
      const perms = c.req.valid("json").permissions;
      if (
        role.slug === "super_admin" &&
        !perms.includes(WILDCARD_PERMISSION) &&
        !perms.includes("rbac:manage")
      ) {
        throw new AppError(
          "SYSTEM_ROLE_PROTECTED",
          "Cannot remove core permissions from super_admin",
          400,
        );
      }
      const updated = await repo.updateRolePermissions(id, perms);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "rbac.role.permissions",
        resource: "rbac",
        targetId: id,
        metadata: { permissions: perms },
      });
      return c.json(updated);
    },
  );

  app.delete("/roles/:id", requirePermission("rbac:manage"), async (c) => {
    const actor = c.get("authUser");
    const id = c.req.param("id");
    const role = await repo.findRole(id);
    if (!role) throw new AppError("NOT_FOUND", "Role not found", 404);
    if (role.isSystem) {
      throw new AppError(
        "SYSTEM_ROLE_PROTECTED",
        "System role cannot be deleted",
        400,
      );
    }
    await repo.deleteRole(id);
    await audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.delete",
      resource: "rbac",
      targetId: id,
      metadata: { slug: role.slug },
    });
    return c.json({ success: true });
  });

  return app;
}
