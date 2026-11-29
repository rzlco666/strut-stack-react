import { hasPermission, type RoleDto, WILDCARD_PERMISSION } from "@strut/core";
import type { AuthContextUser } from "../shared/ports";
import { AppError } from "./errors";

export function actorHoldsAllPermissions(
  actorPerms: readonly string[],
  requiredPerms: readonly string[],
): boolean {
  if (hasPermission(actorPerms, WILDCARD_PERMISSION)) return true;
  return requiredPerms.every(
    (p) => p !== WILDCARD_PERMISSION && hasPermission(actorPerms, p),
  );
}

export function assertCanGrantPermissions(
  actor: AuthContextUser,
  perms: readonly string[],
): void {
  if (!actorHoldsAllPermissions(actor.permissions, perms)) {
    throw new AppError(
      "FORBIDDEN",
      "Cannot grant permissions you do not hold",
      403,
    );
  }
}

export function assertCanAssignRoles(
  actor: AuthContextUser,
  roleIds: readonly string[],
  allRoles: readonly RoleDto[],
): void {
  const byId = new Map(allRoles.map((r) => [r.id, r]));
  for (const rid of roleIds) {
    const role = byId.get(rid);
    if (!role) {
      throw new AppError("NOT_FOUND", "Role not found", 404);
    }
    if (!actorHoldsAllPermissions(actor.permissions, role.permissions)) {
      throw new AppError(
        "FORBIDDEN",
        "Cannot assign a role with permissions you do not hold",
        403,
      );
    }
  }
}

export function assertCanManageUserPermissions(
  actor: AuthContextUser,
  targetPerms: readonly string[],
): void {
  if (!actorHoldsAllPermissions(actor.permissions, targetPerms)) {
    throw new AppError(
      "FORBIDDEN",
      "Cannot modify a user with permissions you do not hold",
      403,
    );
  }
}
