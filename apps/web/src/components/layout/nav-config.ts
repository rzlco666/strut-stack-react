import type { TranslationKey } from "@strut/core";
import {
  Bell,
  Database,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Palette,
  Settings,
  Shield,
  UserCog,
  Users,
} from "lucide-react";

export interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
  permission?: string;
}

export interface NavSection {
  titleKey: TranslationKey;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    titleKey: "nav.workspace",
    items: [
      { to: "/dashboard", labelKey: "nav.overview", icon: LayoutDashboard },
      {
        to: "/dashboard/data",
        labelKey: "nav.records",
        icon: Database,
        permission: "records:read",
      },
      {
        to: "/dashboard/notifications",
        labelKey: "nav.notifications",
        icon: Bell,
        permission: "notifications:read",
      },
      // @strut:gen:web-nav
    ],
  },
  {
    titleKey: "nav.administration",
    items: [
      {
        to: "/dashboard/users",
        labelKey: "nav.users",
        icon: Users,
        permission: "users:read",
      },
      {
        to: "/dashboard/groups",
        labelKey: "nav.groups",
        icon: FolderKanban,
        permission: "groups:read",
      },
      {
        to: "/dashboard/rbac",
        labelKey: "nav.rbac",
        icon: Shield,
        permission: "rbac:read",
      },
      {
        to: "/dashboard/audit",
        labelKey: "nav.audit",
        icon: FileText,
        permission: "audit:read",
      },
      {
        to: "/dashboard/settings",
        labelKey: "nav.settings",
        icon: Settings,
        permission: "settings:read",
      },
    ],
  },
  {
    titleKey: "nav.accountCraft",
    items: [
      {
        to: "/dashboard/profile",
        labelKey: "nav.profile",
        icon: UserCog,
        permission: "profile:manage",
      },
      {
        to: "/dashboard/design-system",
        labelKey: "nav.designSystem",
        icon: Palette,
      },
    ],
  },
];
