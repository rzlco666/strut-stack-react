import type { CreateRoleInput, RoleDto, UpdateRoleInput } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import {
  groupRoles,
  permissions,
  rolePermissions,
  roles,
  userGroups,
  userRoles,
} from "@strut/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { RbacRepository } from "../domain/rbac.port";

export class DrizzleRbacRepository implements RbacRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const roleRows = await tx
          .select()
          .from(roles)
          .where(eq(roles.workspaceId, workspaceId))
          .orderBy(asc(roles.createdAt));
        const rpRows = await tx
          .select()
          .from(rolePermissions)
          .where(eq(rolePermissions.workspaceId, workspaceId));
        const permRows = await tx.select().from(permissions);
        const permMap = new Map<string, string[]>();
        for (const rp of rpRows) {
          const list = permMap.get(rp.roleId) ?? [];
          list.push(rp.permissionCode);
          permMap.set(rp.roleId, list);
        }
        return {
          roles: roleRows.map((r) => ({
            id: r.id,
            slug: r.slug,
            name: r.name,
            description: r.description,
            isSystem: r.isSystem,
            permissions: permMap.get(r.id) ?? [],
          })),
          permissions: permRows,
        };
      }),
    );
  }

  async findRole(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [r] = await tx
          .select()
          .from(roles)
          .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)));
        if (!r) return null;
        const rps = await tx
          .select()
          .from(rolePermissions)
          .where(
            and(
              eq(rolePermissions.workspaceId, workspaceId),
              eq(rolePermissions.roleId, id),
            ),
          );
        return {
          id: r.id,
          slug: r.slug,
          name: r.name,
          description: r.description,
          isSystem: r.isSystem,
          permissions: rps.map((p) => p.permissionCode),
        } satisfies RoleDto;
      }),
    );
  }

  async getUserEffectiveRoleIds(workspaceId: string, userId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const uRoles = await tx
          .select({ roleId: userRoles.roleId })
          .from(userRoles)
          .where(
            and(
              eq(userRoles.workspaceId, workspaceId),
              eq(userRoles.userId, userId),
            ),
          );
        const uGroups = await tx
          .select({ groupId: userGroups.groupId })
          .from(userGroups)
          .where(
            and(
              eq(userGroups.workspaceId, workspaceId),
              eq(userGroups.userId, userId),
            ),
          );
        const gIds = uGroups.map((g) => g.groupId);
        const gRoles =
          gIds.length > 0
            ? await tx
                .select({ roleId: groupRoles.roleId })
                .from(groupRoles)
                .where(
                  and(
                    eq(groupRoles.workspaceId, workspaceId),
                    inArray(groupRoles.groupId, gIds),
                  ),
                )
            : [];
        return Array.from(
          new Set([
            ...uRoles.map((r) => r.roleId),
            ...gRoles.map((r) => r.roleId),
          ]),
        );
      }),
    );
  }

  async createRole(workspaceId: string, input: CreateRoleInput) {
    const id = `role_${crypto.randomUUID().slice(0, 8)}`;
    const uniquePerms = Array.from(new Set(input.permissions));
    return dbTry(
      () =>
        withTenantDb(this.db, workspaceId, async (tx) => {
          const [created] = await tx
            .insert(roles)
            .values({
              id,
              workspaceId,
              slug: input.slug,
              name: input.name,
              description: input.description ?? null,
              isSystem: false,
            })
            .returning();
          if (!created) throw new Error("Failed to create role");
          if (uniquePerms.length > 0) {
            await tx.insert(rolePermissions).values(
              uniquePerms.map((code) => ({
                workspaceId,
                roleId: id,
                permissionCode: code,
              })),
            );
          }
          return {
            id: created.id,
            slug: created.slug,
            name: created.name,
            description: created.description,
            isSystem: created.isSystem,
            permissions: uniquePerms,
          };
        }),
      "Role slug already exists",
    );
  }

  async updateRole(workspaceId: string, id: string, input: UpdateRoleInput) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [updated] = await tx
          .update(roles)
          .set({
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
          })
          .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)))
          .returning();
        if (!updated) return null;
        const rps = await tx
          .select()
          .from(rolePermissions)
          .where(
            and(
              eq(rolePermissions.workspaceId, workspaceId),
              eq(rolePermissions.roleId, id),
            ),
          );
        return {
          id: updated.id,
          slug: updated.slug,
          name: updated.name,
          description: updated.description,
          isSystem: updated.isSystem,
          permissions: rps.map((p) => p.permissionCode),
        };
      }),
    );
  }

  async updateRolePermissions(
    workspaceId: string,
    id: string,
    perms: string[],
  ) {
    const uniquePerms = Array.from(new Set(perms));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .delete(rolePermissions)
          .where(
            and(
              eq(rolePermissions.workspaceId, workspaceId),
              eq(rolePermissions.roleId, id),
            ),
          );
        if (uniquePerms.length > 0) {
          await tx.insert(rolePermissions).values(
            uniquePerms.map((code) => ({
              workspaceId,
              roleId: id,
              permissionCode: code,
            })),
          );
        }
        const [r] = await tx
          .select()
          .from(roles)
          .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)));
        if (!r) return null;
        return {
          id: r.id,
          slug: r.slug,
          name: r.name,
          description: r.description,
          isSystem: r.isSystem,
          permissions: uniquePerms,
        };
      }),
    );
  }

  async deleteRole(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const res = await tx
          .delete(roles)
          .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)))
          .returning({ id: roles.id });
        return res.length > 0;
      }),
    );
  }
}
