import type { CreateRoleInput, RoleDto } from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  groupRoles,
  permissions,
  rolePermissions,
  roles,
  userGroups,
  userRoles,
} from "@strut/db/schema";
import { eq, inArray } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { RbacRepository } from "../domain/rbac.port";

export class DrizzleRbacRepository implements RbacRepository {
  constructor(private readonly db: StrutDb) {}

  private async hydrate(
    rows: (typeof roles.$inferSelect)[],
  ): Promise<RoleDto[]> {
    if (rows.length === 0) return [];
    const roleIds = rows.map((r) => r.id);
    const rp = await this.db
      .select()
      .from(rolePermissions)
      .where(inArray(rolePermissions.roleId, roleIds));
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: rp
        .filter((x) => x.roleId === r.id)
        .map((x) => x.permissionCode),
    }));
  }

  list() {
    return dbTry(async () => {
      const [rRows, pRows] = await Promise.all([
        this.db.select().from(roles),
        this.db.select().from(permissions),
      ]);
      return { roles: await this.hydrate(rRows), permissions: pRows };
    });
  }

  findRole(id: string) {
    return dbTry(async () => {
      const [row] = await this.db.select().from(roles).where(eq(roles.id, id));
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    });
  }

  getUserEffectiveRoleIds(userId: string) {
    return dbTry(async () => {
      const [directRows, groupRows] = await Promise.all([
        this.db
          .select({ roleId: userRoles.roleId })
          .from(userRoles)
          .where(eq(userRoles.userId, userId)),
        this.db
          .select({ roleId: groupRoles.roleId })
          .from(userGroups)
          .innerJoin(groupRoles, eq(userGroups.groupId, groupRoles.groupId))
          .where(eq(userGroups.userId, userId)),
      ]);
      return Array.from(
        new Set([
          ...directRows.map((r) => r.roleId),
          ...groupRows.map((r) => r.roleId),
        ]),
      );
    });
  }

  createRole(input: CreateRoleInput) {
    return dbTry(async () => {
      const id = `role_${crypto.randomUUID().slice(0, 8)}`;
      const uniquePerms = Array.from(new Set(input.permissions));
      const row = await this.db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(roles)
          .values({
            id,
            slug: input.slug,
            name: input.name,
            description: input.description ?? null,
            isSystem: false,
          })
          .returning();
        if (uniquePerms.length > 0) {
          await tx.insert(rolePermissions).values(
            uniquePerms.map((permissionCode) => ({
              roleId: id,
              permissionCode,
            })),
          );
        }
        return inserted;
      });
      if (!row) throw new Error("Failed to create role");
      const hydrated = await this.hydrate([row]);
      const dto = hydrated[0];
      if (!dto) throw new Error("Failed to hydrate role");
      return dto;
    }, "Role slug already exists");
  }

  updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ) {
    return dbTry(async () => {
      const [row] = await this.db
        .update(roles)
        .set(input)
        .where(eq(roles.id, id))
        .returning();
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    });
  }

  updateRolePermissions(id: string, perms: string[]) {
    return dbTry(async () => {
      const uniquePerms = Array.from(new Set(perms));
      const row = await this.db.transaction(async (tx) => {
        const [found] = await tx.select().from(roles).where(eq(roles.id, id));
        if (!found) return null;
        await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
        if (uniquePerms.length > 0) {
          await tx.insert(rolePermissions).values(
            uniquePerms.map((permissionCode) => ({
              roleId: id,
              permissionCode,
            })),
          );
        }
        return found;
      });
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    });
  }

  deleteRole(id: string) {
    return dbTry(async () => {
      const del = await this.db
        .delete(roles)
        .where(eq(roles.id, id))
        .returning({ id: roles.id });
      return del.length > 0;
    });
  }
}
