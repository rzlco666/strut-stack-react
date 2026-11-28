export interface PermissionDefinition {
  code: string;
  resource: string;
  action: string;
  description: string;
}

export const DEFAULT_PERMISSIONS: readonly PermissionDefinition[] = [
  {
    code: "records:read",
    resource: "records",
    action: "read",
    description: "View records",
  },
  {
    code: "records:create",
    resource: "records",
    action: "create",
    description: "Create records",
  },
  {
    code: "records:update",
    resource: "records",
    action: "update",
    description: "Update records",
  },
  {
    code: "records:delete",
    resource: "records",
    action: "delete",
    description: "Delete records",
  },
  {
    code: "users:read",
    resource: "users",
    action: "read",
    description: "View users",
  },
  {
    code: "users:manage",
    resource: "users",
    action: "manage",
    description: "Manage users, roles, and status",
  },
  {
    code: "groups:read",
    resource: "groups",
    action: "read",
    description: "View groups",
  },
  {
    code: "groups:manage",
    resource: "groups",
    action: "manage",
    description: "Manage groups and memberships",
  },
  {
    code: "rbac:read",
    resource: "rbac",
    action: "read",
    description: "View roles and permissions",
  },
  {
    code: "rbac:manage",
    resource: "rbac",
    action: "manage",
    description: "Manage roles and permission matrix",
  },
  {
    code: "audit:read",
    resource: "audit",
    action: "read",
    description: "View audit logs",
  },
  {
    code: "settings:read",
    resource: "settings",
    action: "read",
    description: "View app settings",
  },
  {
    code: "settings:manage",
    resource: "settings",
    action: "manage",
    description: "Update app settings",
  },
  {
    code: "notifications:read",
    resource: "notifications",
    action: "read",
    description: "View notifications",
  },
  {
    code: "notifications:manage",
    resource: "notifications",
    action: "manage",
    description: "Manage notifications",
  },
  {
    code: "profile:manage",
    resource: "profile",
    action: "manage",
    description: "Manage own profile and sessions",
  },
  {
    code: "workspaces:read",
    resource: "workspaces",
    action: "read",
    description: "View workspaces and quotas",
  },
  {
    code: "workspaces:manage",
    resource: "workspaces",
    action: "manage",
    description: "Create and update workspaces",
  },
  {
    code: "approvals:read",
    resource: "approvals",
    action: "read",
    description: "View approval workflows",
  },
  {
    code: "approvals:create",
    resource: "approvals",
    action: "create",
    description: "Submit approval requests",
  },
  {
    code: "approvals:decide",
    resource: "approvals",
    action: "decide",
    description: "Approve or reject governance requests",
  },
  {
    code: "webhooks:read",
    resource: "webhooks",
    action: "read",
    description: "View webhook endpoints and deliveries",
  },
  {
    code: "webhooks:manage",
    resource: "webhooks",
    action: "manage",
    description: "Manage webhook endpoints and secrets",
  },
  // @strut:gen:permissions
] as const;

export const WILDCARD_PERMISSION = "*:*";
