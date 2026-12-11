import {
  err,
  hasPermission,
  ok,
  type Result,
  type RoleDto,
  WILDCARD_PERMISSION,
} from "@strut/core";
import type {
  TenantAdminCountSimulation,
  UsersRepository,
} from "../modules/users/domain/users.port";
import type { AuthContextUser } from "../shared/ports";
import type { DomainError } from "./domain-error";

export function actorHoldsAllPermissions(
  actorPerms: readonly string[],
  requiredPerms: readonly string[],
): boolean {
  if (hasPermission(actorPerms, WILDCARD_PERMISSION)) return true;
  return requiredPerms.every(
    (p) => p !== WILDCARD_PERMISSION && hasPermission(actorPerms, p),
  );
}

export function checkCanGrantPermissions(
  actor: AuthContextUser,
  perms: readonly string[],
): Result<void, DomainError> {
  if (!actorHoldsAllPermissions(actor.permissions, perms)) {
    return err({
      type: "FORBIDDEN",
      message: "Cannot grant permissions you do not hold",
    });
  }
  return ok(undefined);
}

export function checkCanAssignRoles(
  actor: AuthContextUser,
  roleIds: readonly string[],
  allRoles: readonly RoleDto[],
): Result<void, DomainError> {
  const byId = new Map(allRoles.map((r) => [r.id, r]));
  for (const rid of roleIds) {
    const role = byId.get(rid);
    if (!role) {
      return err({ type: "NOT_FOUND", message: "Role not found" });
    }
    if (!actorHoldsAllPermissions(actor.permissions, role.permissions)) {
      return err({
        type: "FORBIDDEN",
        message: "Cannot assign a role with permissions you do not hold",
      });
    }
  }
  return ok(undefined);
}

export function checkCanManageUserPermissions(
  actor: AuthContextUser,
  targetPerms: readonly string[],
): Result<void, DomainError> {
  if (!actorHoldsAllPermissions(actor.permissions, targetPerms)) {
    return err({
      type: "FORBIDDEN",
      message: "Cannot modify a user with permissions you do not hold",
    });
  }
  return ok(undefined);
}

export function assertActorCanAssignGroups(
  actor: AuthContextUser,
  groupIds: readonly string[],
  allRoles: readonly RoleDto[],
  allGroups: ReadonlyArray<{ id: string; roleIds: string[] }>,
): Result<void, DomainError> {
  for (const gid of groupIds) {
    const grp = allGroups.find((g) => g.id === gid);
    if (!grp) {
      return err({ type: "NOT_FOUND", message: "Group not found" });
    }
    const roleCheck = checkCanAssignRoles(actor, grp.roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
  }
  return ok(undefined);
}

export const isTenantAdminSlug = (slug: string): boolean =>
  slug === "tenant_admin" || slug === "super_admin";

export const isTenantAdminRoleId = (
  roleId: string,
  roles: ReadonlyArray<{ id: string; slug: string }>,
): boolean => {
  const role = roles.find((r) => r.id === roleId);
  return role ? isTenantAdminSlug(role.slug) : false;
};

export function tenantAdminRoleIds(
  allRoles: ReadonlyArray<{ id: string; slug: string }>,
): ReadonlySet<string> {
  return new Set(
    allRoles.filter((r) => isTenantAdminSlug(r.slug)).map((r) => r.id),
  );
}

export const isEffectiveTenantAdmin = (
  target: {
    roles: ReadonlyArray<{ slug: string }>;
    groups: ReadonlyArray<{ id: string }>;
  },
  allRoles: ReadonlyArray<{ id: string; slug: string }>,
  allGroups: ReadonlyArray<{ id: string; roleIds: string[] }>,
  adminRoleIds: ReadonlySet<string> = tenantAdminRoleIds(allRoles),
): boolean => {
  if (target.roles.some((r) => isTenantAdminSlug(r.slug))) return true;
  return target.groups.some((tg) => {
    const group = allGroups.find((g) => g.id === tg.id);
    return group?.roleIds.some((rid) => adminRoleIds.has(rid)) ?? false;
  });
};

export async function assertTenantAdminSurvives(
  usersRepo: UsersRepository,
  workspaceId: string,
  simulation: TenantAdminCountSimulation,
  message: string,
): Promise<Result<void, DomainError>> {
  const countRes = await usersRepo.countSimulatedActiveTenantAdmins(
    workspaceId,
    simulation,
  );
  if (!countRes.ok) return countRes;
  if (countRes.data < 1) {
    return err({ type: "LAST_SUPER_ADMIN_PROTECTED", message } as const);
  }
  return ok(undefined);
}
