import { hasPermission } from "@strut/core";
import { Badge, cn, PageHeader } from "@strut/ui-web";
import type { ReactNode } from "react";
import {
  ADMIN_PAGE_KEYS,
  type AdminNavItem,
  type AdminPageComponent,
  type AdminPageKey,
  type AdminPageOverrides,
  type AdminPageProps,
  type AdminPageRegistry,
} from "./types";

export interface AdminPageFrameProps {
  title: string;
  description: string;
  badgeLabel?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function AdminPageFrame({
  title,
  description,
  badgeLabel,
  actions,
  children,
  className,
}: AdminPageFrameProps) {
  return (
    <section className={cn("space-y-6", className)}>
      <PageHeader
        title={title}
        description={description}
        {...(badgeLabel !== undefined
          ? { badge: <Badge tone="neutral">{badgeLabel}</Badge> }
          : {})}
        {...(actions !== undefined ? { actions } : {})}
      />
      <div className="rounded-card border border-border-hairline bg-surface-elevated p-5 shadow-[var(--strut-shadow-card)]">
        {children ?? (
          <p className="text-body text-text-secondary">
            Mount a custom page override in your admin registry to customize
            this view.
          </p>
        )}
      </div>
    </section>
  );
}

interface DefaultPageMeta {
  title: string;
  description: string;
  badge: string;
}

const DEFAULT_PAGE_META: Record<AdminPageKey, DefaultPageMeta> = {
  overview: {
    title: "Overview",
    description: "Workspace summary, activity signals, and quick links.",
    badge: "Core",
  },
  users: {
    title: "Users",
    description: "Manage workspace members, invitations, and account status.",
    badge: "Governance",
  },
  groups: {
    title: "Groups",
    description: "Organize members into teams with shared role assignments.",
    badge: "Governance",
  },
  rbac: {
    title: "Roles and permissions",
    description: "Configure access policies and permission matrices.",
    badge: "Governance",
  },
  workspaces: {
    title: "Workspaces",
    description: "Manage tenant isolation, plans, and resource quotas.",
    badge: "Platform",
  },
  audit: {
    title: "Audit log",
    description: "Inspect security events and administrative changes.",
    badge: "Governance",
  },
  notifications: {
    title: "Notifications",
    description: "Review system alerts and workspace delivery status.",
    badge: "Operations",
  },
  settings: {
    title: "Settings",
    description: "Configure application branding, policies, and preferences.",
    badge: "Governance",
  },
  profile: {
    title: "Profile",
    description: "Manage personal details, security credentials, and sessions.",
    badge: "Account",
  },
  approvals: {
    title: "Approvals",
    description: "Review maker-checker requests pending administrative action.",
    badge: "Operations",
  },
  webhooks: {
    title: "Webhooks",
    description: "Manage outbound event endpoints and delivery history.",
    badge: "Platform",
  },
  analytics: {
    title: "Analytics",
    description: "Track operational metrics and workspace usage trends.",
    badge: "Operations",
  },
};

function DefaultAdminPageView({
  fallbackKey,
  pageKey,
  brandName,
}: AdminPageProps & { fallbackKey: AdminPageKey }) {
  const meta = DEFAULT_PAGE_META[pageKey ?? fallbackKey];
  return (
    <AdminPageFrame
      title={meta.title}
      description={
        brandName ? `${meta.description} (${brandName})` : meta.description
      }
      badgeLabel={meta.badge}
    />
  );
}

function DefaultOverviewPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="overview" />;
}
function DefaultUsersPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="users" />;
}
function DefaultGroupsPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="groups" />;
}
function DefaultRbacPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="rbac" />;
}
function DefaultWorkspacesPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="workspaces" />;
}
function DefaultAuditPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="audit" />;
}
function DefaultNotificationsPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="notifications" />;
}
function DefaultSettingsPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="settings" />;
}
function DefaultProfilePage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="profile" />;
}
function DefaultApprovalsPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="approvals" />;
}
function DefaultWebhooksPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="webhooks" />;
}
function DefaultAnalyticsPage(props: AdminPageProps) {
  return <DefaultAdminPageView {...props} fallbackKey="analytics" />;
}

export const DEFAULT_ADMIN_PAGES: Readonly<
  Record<AdminPageKey, AdminPageComponent>
> = {
  overview: DefaultOverviewPage,
  users: DefaultUsersPage,
  groups: DefaultGroupsPage,
  rbac: DefaultRbacPage,
  workspaces: DefaultWorkspacesPage,
  audit: DefaultAuditPage,
  notifications: DefaultNotificationsPage,
  settings: DefaultSettingsPage,
  profile: DefaultProfilePage,
  approvals: DefaultApprovalsPage,
  webhooks: DefaultWebhooksPage,
  analytics: DefaultAnalyticsPage,
};

export function createAdminPageRegistry(
  defaults: Readonly<
    Record<AdminPageKey, AdminPageComponent>
  > = DEFAULT_ADMIN_PAGES,
  overrides?: AdminPageOverrides,
): AdminPageRegistry {
  const overrideSet = new Set<AdminPageKey>();
  const resolved: Record<AdminPageKey, AdminPageComponent> = { ...defaults };

  if (overrides) {
    for (const key of ADMIN_PAGE_KEYS) {
      const candidate = overrides[key];
      if (candidate !== undefined) {
        resolved[key] = candidate;
        overrideSet.add(key);
      }
    }
  }

  return {
    pages: resolved,
    getPage: (key) => resolved[key],
    hasOverride: (key) => overrideSet.has(key),
    listKeys: () => ADMIN_PAGE_KEYS,
    overriddenKeys: () => Array.from(overrideSet),
  };
}

export const DEFAULT_ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { key: "overview", label: "Overview", path: "/admin", section: "Operations" },
  {
    key: "analytics",
    label: "Analytics",
    path: "/admin/analytics",
    section: "Operations",
  },
  {
    key: "approvals",
    label: "Approvals",
    path: "/admin/approvals",
    section: "Operations",
    permission: "approvals:read",
  },
  {
    key: "notifications",
    label: "Notifications",
    path: "/admin/notifications",
    section: "Operations",
    permission: "notifications:read",
  },
  {
    key: "workspaces",
    label: "Workspaces",
    path: "/admin/workspaces",
    section: "Platform",
    permission: "workspaces:read",
  },
  {
    key: "webhooks",
    label: "Webhooks",
    path: "/admin/webhooks",
    section: "Platform",
    permission: "webhooks:read",
  },
  {
    key: "users",
    label: "Users",
    path: "/admin/users",
    section: "Governance",
    permission: "users:read",
  },
  {
    key: "groups",
    label: "Groups",
    path: "/admin/groups",
    section: "Governance",
    permission: "groups:read",
  },
  {
    key: "rbac",
    label: "Roles and permissions",
    path: "/admin/rbac",
    section: "Governance",
    permission: "rbac:read",
  },
  {
    key: "audit",
    label: "Audit log",
    path: "/admin/audit",
    section: "Governance",
    permission: "audit:read",
  },
  {
    key: "settings",
    label: "Settings",
    path: "/admin/settings",
    section: "Governance",
    permission: "settings:read",
  },
  {
    key: "profile",
    label: "Profile",
    path: "/admin/profile",
    section: "Account",
  },
];

export function composeAdminNav(
  defaults: readonly AdminNavItem[],
  customItems: readonly AdminNavItem[] = [],
  hiddenKeys?: readonly string[],
): AdminNavItem[] {
  const hidden = new Set(hiddenKeys ?? []);
  const result: AdminNavItem[] = [];
  const indexByKey = new Map<string, number>();

  for (const item of defaults) {
    if (hidden.has(item.key)) continue;
    indexByKey.set(item.key, result.length);
    result.push(item);
  }

  for (const item of customItems) {
    if (hidden.has(item.key)) continue;
    const existingIndex = indexByKey.get(item.key);
    if (existingIndex !== undefined) {
      result[existingIndex] = item;
    } else {
      indexByKey.set(item.key, result.length);
      result.push(item);
    }
  }

  return result;
}

export function filterAdminNavByPermissions(
  items: readonly AdminNavItem[],
  permissions?: readonly string[],
): AdminNavItem[] {
  if (!permissions) return [...items];
  return items.filter(
    (item) => !item.permission || hasPermission(permissions, item.permission),
  );
}
