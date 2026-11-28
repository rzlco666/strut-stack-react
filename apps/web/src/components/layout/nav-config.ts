import {
  Bell,
  CircleCheck,
  Database,
  FileText,
  Folder,
  Gear,
  House,
  Layers,
  Palette,
  Person,
  Persons,
  PlugConnection,
  Shield,
} from "@gravity-ui/icons";
import type { TranslationKey } from "@strut/core";

export interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: typeof House;
  permission?: string;
}

export interface NavSection {
  titleKey: TranslationKey;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    titleKey: "nav.section.operations",
    items: [
      { to: "/dashboard", labelKey: "nav.overview", icon: House },
      {
        to: "/dashboard/data",
        labelKey: "nav.records",
        icon: Database,
        permission: "records:read",
      },
      {
        to: "/dashboard/approvals",
        labelKey: "nav.approvals",
        icon: CircleCheck,
        permission: "approvals:read",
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
    titleKey: "nav.section.platform",
    items: [
      {
        to: "/dashboard/workspaces",
        labelKey: "nav.workspaces",
        icon: Layers,
        permission: "workspaces:read",
      },
      {
        to: "/dashboard/webhooks",
        labelKey: "nav.webhooks",
        icon: PlugConnection,
        permission: "webhooks:read",
      },
    ],
  },
  {
    titleKey: "nav.section.governance",
    items: [
      {
        to: "/dashboard/users",
        labelKey: "nav.users",
        icon: Persons,
        permission: "users:read",
      },
      {
        to: "/dashboard/groups",
        labelKey: "nav.groups",
        icon: Folder,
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
        icon: Gear,
        permission: "settings:read",
      },
    ],
  },
  {
    titleKey: "nav.section.system",
    items: [
      { to: "/dashboard/profile", labelKey: "nav.profile", icon: Person },
      {
        to: "/dashboard/design-system",
        labelKey: "nav.designSystem",
        icon: Palette,
      },
    ],
  },
];
