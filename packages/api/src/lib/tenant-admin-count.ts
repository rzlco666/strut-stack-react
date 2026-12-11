import type { StrutTx } from "@strut/db";
import {
  groupRoles,
  roles,
  userGroups,
  userRoles,
  workspaceMembers,
} from "@strut/db/schema";
import { and, eq } from "drizzle-orm";
import type { TenantAdminCountSimulation } from "../modules/users/domain/users.port";
import { isEffectiveTenantAdmin, tenantAdminRoleIds } from "./privilege-guard";
import { rowsToMultimap } from "./sql-helpers";

export async function countActiveTenantAdmins(
  tx: StrutTx,
  workspaceId: string,
  opts?: TenantAdminCountSimulation,
): Promise<number> {
  const roleRows = await tx
    .select({ id: roles.id, slug: roles.slug })
    .from(roles)
    .where(eq(roles.workspaceId, workspaceId));
  const roleById = new Map(roleRows.map((r) => [r.id, r]));
  const adminRoleIds = tenantAdminRoleIds(roleRows);

  const members = await tx
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.status, "active"),
      ),
    );

  const urRows = await tx
    .select({ userId: userRoles.userId, roleId: userRoles.roleId })
    .from(userRoles)
    .where(eq(userRoles.workspaceId, workspaceId));
  const directRolesByUser = rowsToMultimap(
    urRows,
    (ur) => ur.userId,
    (ur) => ur.roleId,
  );

  const ugRows = await tx
    .select({ userId: userGroups.userId, groupId: userGroups.groupId })
    .from(userGroups)
    .where(eq(userGroups.workspaceId, workspaceId));
  const groupsByUser = rowsToMultimap(
    ugRows,
    (ug) => ug.userId,
    (ug) => ug.groupId,
  );

  const grRows = await tx
    .select({ groupId: groupRoles.groupId, roleId: groupRoles.roleId })
    .from(groupRoles)
    .where(eq(groupRoles.workspaceId, workspaceId));
  const roleIdsByGroup = rowsToMultimap(
    grRows,
    (gr) => gr.groupId,
    (gr) => gr.roleId,
  );
  if (opts?.groupRoleOverride) {
    roleIdsByGroup.set(
      opts.groupRoleOverride.groupId,
      opts.groupRoleOverride.roleIds,
    );
  }
  const allGroups = [...roleIdsByGroup.entries()].map(([id, roleIds]) => ({
    id,
    roleIds,
  }));

  let adminCount = 0;
  for (const m of members) {
    if (opts?.excludeMemberUserId && m.userId === opts.excludeMemberUserId) {
      continue;
    }
    function resolveMemberGroupIds(
      userId: string,
      groupsByUser: Map<string, string[]>,
      opts?: TenantAdminCountSimulation,
    ): string[] {
      if (opts?.userGroupOverride?.userId === userId) {
        return opts.userGroupOverride.groupIds;
      }
      const base = groupsByUser.get(userId) ?? [];
      if (!opts?.groupMemberOverride) return base;
      const { groupId, memberIds } = opts.groupMemberOverride;
      const filtered = base.filter((gid) => gid !== groupId);
      if (memberIds.includes(userId)) filtered.push(groupId);
      return filtered;
    }

    const roleIds =
      opts?.userRoleOverride?.userId === m.userId
        ? opts.userRoleOverride.roleIds
        : (directRolesByUser.get(m.userId) ?? []);
    const memberGroupIds = resolveMemberGroupIds(m.userId, groupsByUser, opts);
    const memberRoles = roleIds.flatMap((rid) => {
      const slug = roleById.get(rid)?.slug;
      return slug ? [{ slug }] : [];
    });
    if (
      isEffectiveTenantAdmin(
        { roles: memberRoles, groups: memberGroupIds.map((id) => ({ id })) },
        roleRows,
        allGroups,
        adminRoleIds,
      )
    ) {
      adminCount += 1;
    }
  }
  return adminCount;
}
