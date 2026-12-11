import type { TranslationKey } from "../i18n/en";
import type { NavIconName } from "./navigation";

export type ReferenceAdminSection =
  | "Operations"
  | "Platform"
  | "Governance"
  | "Account";

export interface ReferenceNavSpec {
  key: string;
  labelKey: TranslationKey;
  icon: NavIconName;
  dashboardSectionKey: TranslationKey;
  adminSection: ReferenceAdminSection;
  dashboardPath?: string;
  adminPath?: string;
  permission?: string;
  webOnly?: boolean;
  adminOnly?: boolean;
}

export const REFERENCE_NAV_SPECS: readonly ReferenceNavSpec[] = [
  {
    key: "overview",
    labelKey: "nav.overview",
    icon: "house",
    dashboardSectionKey: "nav.section.operations",
    adminSection: "Operations",
    dashboardPath: "/dashboard",
    adminPath: "/admin",
  },
  {
    key: "records",
    labelKey: "nav.records",
    icon: "database",
    dashboardSectionKey: "nav.section.operations",
    adminSection: "Operations",
    dashboardPath: "/dashboard/data",
    permission: "records:read",
    webOnly: true,
  },
  {
    key: "analytics",
    labelKey: "nav.analytics",
    icon: "chart",
    dashboardSectionKey: "nav.section.operations",
    adminSection: "Operations",
    adminPath: "/admin/analytics",
    adminOnly: true,
  },
  {
    key: "approvals",
    labelKey: "nav.approvals",
    icon: "circle-check",
    dashboardSectionKey: "nav.section.operations",
    adminSection: "Operations",
    dashboardPath: "/dashboard/approvals",
    adminPath: "/admin/approvals",
    permission: "approvals:read",
  },
  {
    key: "notifications",
    labelKey: "nav.notifications",
    icon: "bell",
    dashboardSectionKey: "nav.section.operations",
    adminSection: "Operations",
    dashboardPath: "/dashboard/notifications",
    adminPath: "/admin/notifications",
    permission: "notifications:read",
  },
  {
    key: "workspaces",
    labelKey: "nav.workspaces",
    icon: "layers",
    dashboardSectionKey: "nav.section.platform",
    adminSection: "Platform",
    dashboardPath: "/dashboard/workspaces",
    adminPath: "/admin/workspaces",
    permission: "workspaces:read",
  },
  {
    key: "webhooks",
    labelKey: "nav.webhooks",
    icon: "plug",
    dashboardSectionKey: "nav.section.platform",
    adminSection: "Platform",
    dashboardPath: "/dashboard/webhooks",
    adminPath: "/admin/webhooks",
    permission: "webhooks:read",
  },
  {
    key: "users",
    labelKey: "nav.users",
    icon: "persons",
    dashboardSectionKey: "nav.section.governance",
    adminSection: "Governance",
    dashboardPath: "/dashboard/users",
    adminPath: "/admin/users",
    permission: "users:read",
  },
  {
    key: "groups",
    labelKey: "nav.groups",
    icon: "folder",
    dashboardSectionKey: "nav.section.governance",
    adminSection: "Governance",
    dashboardPath: "/dashboard/groups",
    adminPath: "/admin/groups",
    permission: "groups:read",
  },
  {
    key: "rbac",
    labelKey: "nav.rbac",
    icon: "shield",
    dashboardSectionKey: "nav.section.governance",
    adminSection: "Governance",
    dashboardPath: "/dashboard/rbac",
    adminPath: "/admin/rbac",
    permission: "rbac:read",
  },
  {
    key: "audit",
    labelKey: "nav.audit",
    icon: "file-text",
    dashboardSectionKey: "nav.section.governance",
    adminSection: "Governance",
    dashboardPath: "/dashboard/audit",
    adminPath: "/admin/audit",
    permission: "audit:read",
  },
  {
    key: "settings",
    labelKey: "nav.settings",
    icon: "gear",
    dashboardSectionKey: "nav.section.governance",
    adminSection: "Governance",
    dashboardPath: "/dashboard/settings",
    adminPath: "/admin/settings",
    permission: "settings:read",
  },
  {
    key: "profile",
    labelKey: "nav.profile",
    icon: "person",
    dashboardSectionKey: "nav.section.system",
    adminSection: "Account",
    dashboardPath: "/dashboard/profile",
    adminPath: "/admin/profile",
  },
  {
    key: "designSystem",
    labelKey: "nav.designSystem",
    icon: "palette",
    dashboardSectionKey: "nav.section.system",
    adminSection: "Account",
    dashboardPath: "/dashboard/design-system",
    webOnly: true,
  },
];

export const DASHBOARD_SECTION_ORDER: readonly TranslationKey[] = [
  "nav.section.operations",
  "nav.section.platform",
  "nav.section.governance",
  "nav.section.system",
];
