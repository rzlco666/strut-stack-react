import { err, ok, type Result, type UserStatus } from "@strut/core";
import type { StrutTx } from "@strut/db";
import type { AuthContextUser } from "../shared/ports";
import {
  loadGroupsPermissionsAndSettings,
  loadUserRolesByWorkspace,
} from "./auth-hydrate-roles";
import { rememberAuthUser } from "./auth-user-cache";
import {
  type AccessibleWorkspaceRow,
  type AuthSessionUserRow,
  NO_WORKSPACE_ACCESS_MESSAGE,
} from "./auth-workspace-access";
import type { DomainError } from "./domain-error";

export async function buildAuthContextUserFromAccess(
  tx: StrutTx,
  u: AuthSessionUserRow,
  sessionId: string,
  activeWs: AccessibleWorkspaceRow,
  accessible: AccessibleWorkspaceRow[],
): Promise<Result<AuthContextUser, DomainError>> {
  const { workspaceSummaries, activeSummary, uRoles } =
    await loadUserRolesByWorkspace(
      tx,
      u.id,
      u.isPlatformAdmin,
      activeWs.id,
      accessible,
    );
  if (!activeSummary) {
    return err({
      type: "NO_WORKSPACE_ACCESS",
      message: NO_WORKSPACE_ACCESS_MESSAGE,
    } as const);
  }
  const authz = await loadGroupsPermissionsAndSettings(
    tx,
    u.id,
    u.isPlatformAdmin,
    activeWs.id,
    uRoles.map((r) => r.id),
  );
  const syntheticPlatformAdmin =
    u.isPlatformAdmin &&
    uRoles.length === 0 &&
    authz.effectiveRoleIds.length === 0;
  const paRole = {
    id: "platform_admin",
    slug: "platform_admin",
    name: "Platform Admin",
  };
  const authUser: AuthContextUser = {
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status as UserStatus,
    isPlatformAdmin: u.isPlatformAdmin,
    activeWorkspaceId: activeWs.id,
    activeWorkspace: activeSummary,
    workspaces: workspaceSummaries,
    roles: syntheticPlatformAdmin ? [paRole] : uRoles,
    groups: authz.uGroups,
    effectiveRoleIds: syntheticPlatformAdmin
      ? ["platform_admin"]
      : authz.effectiveRoleIds,
    permissions: authz.permissions,
    maintenanceMode: authz.maintenanceMode,
    sessionId,
  };
  rememberAuthUser(sessionId, activeWs.id, activeWs.authzVersion, authUser);
  return ok(authUser);
}
