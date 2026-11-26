import { WILDCARD_PERMISSION } from "./permissions";

export function resolveEffectivePermissions(
  directRolePerms: readonly string[],
  groupRolePerms: readonly string[],
): string[] {
  const set = new Set<string>();
  for (const p of directRolePerms) set.add(p);
  for (const p of groupRolePerms) set.add(p);
  return Array.from(set).sort();
}

export function hasPermission(
  effectivePerms: readonly string[],
  required: string,
): boolean {
  if (effectivePerms.includes(WILDCARD_PERMISSION)) return true;
  if (effectivePerms.includes(required)) return true;
  const [resource] = required.split(":");
  if (resource && effectivePerms.includes(`${resource}:*`)) return true;
  return false;
}
