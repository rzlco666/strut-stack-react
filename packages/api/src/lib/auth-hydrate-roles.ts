import { resolveEffectivePermissions, WILDCARD_PERMISSION } from "@strut/core";
import type { StrutTx } from "@strut/db";
import {
  appSettings,
  groupRoles,
  groups,
  rolePermissions,
  roles,
  userGroups,
  userRoles,
} from "@strut/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import {
  type AccessibleWorkspaceRow,
  membershipSummary,
  pickMembershipSummary,
} from "./auth-workspace-access";
import { rowsToMultimap, uniqueStrings } from "./sql-helpers";

type RoleSummary = { id: string; slug: string; name: string };

export async function loadUserRolesByWorkspace(
  tx: StrutTx,
  userId: string,
  isPlatformAdmin: boolean,
  activeWorkspaceId: string,
  accessible: AccessibleWorkspaceRow[],
) {
  if (isPlatformAdmin) {
    const workspaceSummaries = accessible.map((w) =>
      membershipSummary(w, ["Platform Admin"]),
    );
    return {
      workspaceSummaries,
      activeSummary: pickMembershipSummary(
        workspaceSummaries,
        activeWorkspaceId,
      ),
      uRoles: [] as RoleSummary[],
    };
  }

  const accessibleIds = accessible.map((w) => w.id);
  const allUserRoles =
    accessibleIds.length > 0
      ? await tx
          .select({
            workspaceId: userRoles.workspaceId,
            id: roles.id,
            slug: roles.slug,
            name: roles.name,
          })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(
            and(
              eq(userRoles.userId, userId),
              inArray(userRoles.workspaceId, accessibleIds),
            ),
          )
      : [];

  const rolesByWorkspace = rowsToMultimap(
    allUserRoles,
    (r) => r.workspaceId,
    (r) => ({ id: r.id, slug: r.slug, name: r.name }),
  );

  const workspaceSummaries = accessible.map((w) =>
    membershipSummary(
      w,
      (rolesByWorkspace.get(w.id) ?? []).map((r) => r.name),
    ),
  );
  return {
    workspaceSummaries,
    activeSummary: pickMembershipSummary(workspaceSummaries, activeWorkspaceId),
    uRoles: rolesByWorkspace.get(activeWorkspaceId) ?? [],
  };
}

export async function loadGroupsPermissionsAndSettings(
  tx: StrutTx,
  userId: string,
  isPlatformAdmin: boolean,
  workspaceId: string,
  directRoleIds: string[],
) {
  const uGroups: { id: string; name: string }[] = [];
  let allRoleIds = [...directRoleIds];
  if (!isPlatformAdmin) {
    const groupRows = await tx
      .select({
        groupId: groups.id,
        groupName: groups.name,
        roleId: groupRoles.roleId,
      })
      .from(userGroups)
      .innerJoin(groups, eq(userGroups.groupId, groups.id))
      .leftJoin(
        groupRoles,
        and(
          eq(groupRoles.groupId, groups.id),
          eq(groupRoles.workspaceId, workspaceId),
        ),
      )
      .where(
        and(
          eq(userGroups.workspaceId, workspaceId),
          eq(userGroups.userId, userId),
        ),
      );
    const groupRoleIds: string[] = [];
    const seen = new Set<string>();
    for (const row of groupRows) {
      if (!seen.has(row.groupId)) {
        seen.add(row.groupId);
        uGroups.push({ id: row.groupId, name: row.groupName });
      }
      if (row.roleId) groupRoleIds.push(row.roleId);
    }
    allRoleIds = uniqueStrings([...allRoleIds, ...groupRoleIds]);
  }
  let basePerms: string[] = [];
  if (!isPlatformAdmin && allRoleIds.length > 0) {
    const perms = await tx
      .select({ code: rolePermissions.permissionCode })
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.workspaceId, workspaceId),
          inArray(rolePermissions.roleId, allRoleIds),
        ),
      );
    basePerms = resolveEffectivePermissions(
      perms.map((p) => p.code),
      [],
    );
  }
  const [settingsRow] = await tx
    .select({ maintenanceMode: appSettings.maintenanceMode })
    .from(appSettings)
    .where(eq(appSettings.id, workspaceId));
  return {
    uGroups,
    effectiveRoleIds: allRoleIds,
    permissions: isPlatformAdmin ? [WILDCARD_PERMISSION] : basePerms,
    maintenanceMode: settingsRow?.maintenanceMode ?? false,
  };
}
