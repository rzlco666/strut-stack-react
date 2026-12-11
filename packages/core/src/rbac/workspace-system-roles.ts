import { DEFAULT_PERMISSIONS, WILDCARD_PERMISSION } from "./permissions";

const MANAGER_SKIP = new Set([
  "rbac:read",
  "rbac:manage",
  "users:manage",
  "groups:manage",
  "settings:manage",
  "workspaces:manage",
  "webhooks:manage",
]);
const managerPermissions = DEFAULT_PERMISSIONS.map((p) => p.code).filter(
  (c) => !MANAGER_SKIP.has(c),
);
const memberPermissions = [
  "records:read",
  "records:create",
  "records:update",
  "notifications:read",
  "notifications:manage",
  "profile:manage",
  "workspaces:read",
  "approvals:read",
  "approvals:create",
] as const;

export const TENANT_ROLE_TEMPLATES = [
  {
    slug: "tenant_admin",
    name: "Tenant Admin",
    description: "Full access within this workspace",
    isSystem: true,
    permissions: [WILDCARD_PERMISSION] as readonly string[],
  },
  {
    slug: "manager",
    name: "Manager",
    description: "Manage records, users, groups, and approvals",
    isSystem: true,
    permissions: managerPermissions,
  },
  {
    slug: "member",
    name: "Member",
    description: "Standard workspace member",
    isSystem: true,
    permissions: memberPermissions,
  },
] as const;

export function buildTenantSystemRoles(workspaceId: string) {
  const suffix = workspaceId.replace(/^ws_/, "");
  return TENANT_ROLE_TEMPLATES.map((tpl) => ({
    id: `role_${suffix}_${tpl.slug}`,
    workspaceId,
    slug: tpl.slug,
    name: tpl.name,
    description: tpl.description,
    isSystem: tpl.isSystem,
    permissions: tpl.permissions,
  }));
}

export type TenantSystemRoleSeed = ReturnType<
  typeof buildTenantSystemRoles
>[number];
