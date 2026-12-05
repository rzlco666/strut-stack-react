import type { ComponentType, ReactNode } from "react";

export const ADMIN_PAGE_KEYS = [
  "overview",
  "users",
  "groups",
  "rbac",
  "workspaces",
  "audit",
  "notifications",
  "settings",
  "profile",
  "approvals",
  "webhooks",
  "analytics",
] as const;

export type AdminPageKey = (typeof ADMIN_PAGE_KEYS)[number];

export interface AdminNavItem {
  key: string;
  label: string;
  path: string;
  section?: string;
  permission?: string;
  icon?: ReactNode;
  badge?: string | number;
}

export interface AdminPageProps {
  pageKey?: AdminPageKey;
  brandName?: string;
}

export type AdminPageComponent = ComponentType<AdminPageProps>;

export type AdminPageOverrides = Partial<
  Record<AdminPageKey, AdminPageComponent>
>;

export interface AdminPageRegistry {
  pages: Readonly<Record<AdminPageKey, AdminPageComponent>>;
  getPage: (key: AdminPageKey) => AdminPageComponent;
  hasOverride: (key: AdminPageKey) => boolean;
  listKeys: () => readonly AdminPageKey[];
  overriddenKeys: () => readonly AdminPageKey[];
}

export interface StrutAdminShellProps {
  brandName: string;
  brandLogo?: ReactNode;
  navItems: readonly AdminNavItem[];
  activePath: string;
  onNavigate: (path: string) => void;
  permissions?: readonly string[];
  headerTitle?: string;
  headerActions?: ReactNode;
  sidebarFooter?: ReactNode;
  className?: string;
  children: ReactNode;
}
