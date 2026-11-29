import {
  CreateRoleInputSchema,
  UpdateRoleInputSchema,
  UpdateRolePermissionsInputSchema,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { AppError } from "../../../lib/errors";
import { assertCanGrantPermissions } from "../../../lib/privilege-guard";
import { validate } from "../../../lib/validate";
import type { MemoryStore } from "../../../shared/memory-store";
import type { AuditLogger } from "../../../shared/ports";
import type { RbacRepository } from "../infrastructure/rbac.memory";

export function createRbacRoutes(
  repo: RbacRepository,
  audit: AuditLogger,
  store?: MemoryStore,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("rbac:read"), async (c) => {
    return c.json(await repo.list());
  });

  app.post(
    "/roles",
    requirePermission("rbac:manage"),
    validate("json", CreateRoleInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
      assertCanGrantPermissions(actor, input.permissions);
      const created = await repo.createRole(input);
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

  app.post("/roles/:id/clone", requirePermission("rbac:manage"), async (c) => {
    const actor = c.get("authUser");
    const { roles } = await repo.list();
    const source = roles.find((r) => r.id === c.req.param("id"));
    if (!source) throw new AppError("NOT_FOUND", "Role not found", 404);
    const suffix = crypto.randomUUID().slice(0, 4);
    const created = await repo.createRole({
      slug: `${source.slug}_copy_${suffix}`,
      name: `${source.name} (Copy)`,
      description: source.description ?? undefined,
      permissions: source.permissions.includes(WILDCARD_PERMISSION)
        ? []
        : source.permissions,
    });
    await audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.clone",
      resource: "rbac",
      targetId: created.id,
      metadata: { sourceId: source.id, slug: created.slug },
    });
    const updated = (await repo.list()).roles.find((r) => r.id === created.id);
    return c.json(updated ?? created, 201);
  });

  app.patch(
    "/roles/:id",
    requirePermission("rbac:manage"),
    validate("json", UpdateRoleInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const existing = await repo.findRole(c.req.param("id"));
      if (!existing) throw new AppError("NOT_FOUND", "Role not found", 404);
      assertCanGrantPermissions(actor, existing.permissions);
      const updated = await repo.updateRole(existing.id, c.req.valid("json"));
      if (!updated) throw new AppError("NOT_FOUND", "Role not found", 404);
      return c.json(updated);
    },
  );

  app.put(
    "/roles/:id/permissions",
    requirePermission("rbac:manage"),
    validate("json", UpdateRolePermissionsInputSchema),
    async (c) => {
      const actor = c.get("authUser");
      const id = c.req.param("id");
      const role = await repo.findRole(id);
      if (!role) throw new AppError("NOT_FOUND", "Role not found", 404);
      const perms = c.req.valid("json").permissions;
      if (role.slug === "super_admin" && !perms.includes(WILDCARD_PERMISSION)) {
        throw new AppError(
          "SYSTEM_ROLE_PROTECTED",
          "Cannot remove core permissions from super_admin",
          400,
        );
      }
      assertCanGrantPermissions(actor, role.permissions);
      assertCanGrantPermissions(actor, perms);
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
    assertCanGrantPermissions(actor, role.permissions);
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

  app.post("/simulate", requirePermission("rbac:read"), async (c) => {
    const body = (await c.req.json()) as {
      userId?: string;
      permission?: string;
    };
    const userId = body.userId ?? "";
    const permission = body.permission ?? "";
    const { roles } = await repo.list();
    const userRoleIds = new Set<string>();
    if (store && userId) {
      const direct = store.userRoles.get(userId);
      if (direct) for (const rid of direct) userRoleIds.add(rid);
      for (const g of store.groups) {
        if (g.memberIds.includes(userId)) {
          for (const rid of g.roleIds) userRoleIds.add(rid);
        }
      }
    }
    const effectiveRoles =
      store && userId ? roles.filter((r) => userRoleIds.has(r.id)) : roles;
    const matchedVia: string[] = [];
    let isWildcard = false;
    for (const role of effectiveRoles) {
      if (role.permissions.includes(WILDCARD_PERMISSION)) {
        isWildcard = true;
        matchedVia.push(`${role.name} (*:*)`);
      } else if (role.permissions.includes(permission)) {
        matchedVia.push(role.name);
      }
    }
    return c.json({
      allowed: matchedVia.length > 0,
      permission,
      userId,
      matchedVia,
      isWildcard,
    });
  });

  return app;
}
