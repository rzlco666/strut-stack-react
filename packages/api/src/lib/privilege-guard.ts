import {
  err,
  hasPermission,
  ok,
  type Result,
  type RoleDto,
  WILDCARD_PERMISSION,
} from "@strut/core";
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
