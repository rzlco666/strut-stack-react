import { sql } from "drizzle-orm";
import { type AnyPgColumn, pgPolicy } from "drizzle-orm/pg-core";

export const STRUT_TENANT_ROLE = "strut_app";
export const STRUT_SYSTEM_ROLE = "strut_system";

export function tenantRlsPolicySql(column: string): string {
  return `"${column}" = nullif(current_setting('app.tenant_id', true), '')`;
}

export function tenantRlsPolicy(
  tableName: string,
  workspaceIdCol: AnyPgColumn,
) {
  const col = workspaceIdCol.name;
  const predicate = sql.raw(tenantRlsPolicySql(col));
  return pgPolicy(`${tableName}_tenant_isolation`, {
    as: "permissive",
    for: "all",
    to: "public",
    using: predicate,
    withCheck: predicate,
  });
}

export const tenantIsolationPolicy = tenantRlsPolicy;

export const TENANT_SCOPED_TABLES: readonly string[] = [
  "workspace_members",
  "roles",
  "role_permissions",
  "groups",
  "user_groups",
  "user_roles",
  "group_roles",
  "records",
  "record_comments",
  "saved_views",
  "approval_requests",
  "webhook_endpoints",
  "webhook_deliveries",
  "audit_logs",
  "app_settings",
  "api_keys",
  "notifications",
  "workspace_navigation",
  "user_navigation_prefs",
  "strut_workspace_invites",
  // @strut:gen:rls-tables
];

export const CORE_TENANT_TABLES: readonly string[] = TENANT_SCOPED_TABLES;

export const TENANT_SCOPED_TABLE_COLS: readonly {
  table: string;
  column: string;
}[] = TENANT_SCOPED_TABLES.map((table) => ({
  table,
  column: table === "app_settings" ? "id" : "workspace_id",
}));
