import type { CreateRoleInput, RoleDto, UpdateRoleInput } from "@strut/core";
import { loadPermissionCatalog, type StrutDb, type StrutTx } from "@strut/db";
import {
  groupRoles,
  rolePermissions,
  roles,
  userGroups,
  userRoles,
} from "@strut/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { rowsToMultimap, uniqueStrings } from "../../../lib/sql-helpers";
import { tenantDbRead } from "../../../lib/tenant-write";
import type { RbacRepository } from "../domain/rbac.port";

type RoleRow = typeof roles.$inferSelect;

function toRoleDto(r: RoleRow, permissions: string[]): RoleDto {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    permissions,
  };
}

async function permissionCodesForRole(
  tx: StrutTx,
  workspaceId: string,
  roleId: string,
): Promise<string[]> {
  const rps = await tx
    .select({ permissionCode: rolePermissions.permissionCode })
    .from(rolePermissions)
    .where(
      and(
        eq(rolePermissions.workspaceId, workspaceId),
        eq(rolePermissions.roleId, roleId),
      ),
    );
  return rps.map((p) => p.permissionCode);
}

export class DrizzleRbacRepository implements RbacRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const roleRows = await tx
        .select()
        .from(roles)
        .where(eq(roles.workspaceId, workspaceId))
        .orderBy(asc(roles.createdAt));
      const rpRows = await tx
        .select()
        .from(rolePermissions)
        .where(eq(rolePermissions.workspaceId, workspaceId));
      const permRows = await loadPermissionCatalog(this.db, tx);
      const permMap = rowsToMultimap(
        rpRows,
        (rp) => rp.roleId,
        (rp) => rp.permissionCode,
      );
      return {
        roles: roleRows.map((r) => toRoleDto(r, permMap.get(r.id) ?? [])),
        permissions: permRows,
      };
    });
  }

  async findRole(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [r] = await tx
        .select()
        .from(roles)
        .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)));
      if (!r) return null;
      return toRoleDto(r, await permissionCodesForRole(tx, workspaceId, id));
    });
  }

  async getUserEffectiveRoleIds(workspaceId: string, userId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
    });
  }

  async createRole(workspaceId: string, input: CreateRoleInput) {
    const id = `role_${crypto.randomUUID().slice(0, 8)}`;
    const uniquePerms = uniqueStrings(input.permissions);
    return tenantDbRead(
      this.db,
      workspaceId,
      async (tx) => {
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
        return toRoleDto(created, uniquePerms);
      },
      "Role slug already exists",
    );
  }

  async updateRole(workspaceId: string, id: string, input: UpdateRoleInput) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return toRoleDto(
        updated,
        await permissionCodesForRole(tx, workspaceId, id),
      );
    });
  }

  async updateRolePermissions(
    workspaceId: string,
    id: string,
    perms: string[],
  ) {
    const uniquePerms = uniqueStrings(perms);
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return toRoleDto(r, uniquePerms);
    });
  }

  async deleteRole(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const res = await tx
        .delete(roles)
        .where(and(eq(roles.workspaceId, workspaceId), eq(roles.id, id)))
        .returning({ id: roles.id });
      return res.length > 0;
    });
  }
}
