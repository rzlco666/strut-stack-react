import type { TranslationKey } from "@strut/core";
import { DASHBOARD_SECTION_ORDER, REFERENCE_NAV_SPECS } from "@strut/core";
import type { NavIconComponent } from "./nav-icons";
import { NAV_ICON_MAP } from "./nav-icons";

export interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: NavIconComponent;
  permission?: string;
}

export interface NavSection {
  titleKey: TranslationKey;
  items: NavItem[];
}

function specToNavItem(
  spec: (typeof REFERENCE_NAV_SPECS)[number],
): NavItem | null {
  if (spec.adminOnly || spec.dashboardPath === undefined) {
    return null;
  }
  return {
    to: spec.dashboardPath,
    labelKey: spec.labelKey,
    icon: NAV_ICON_MAP[spec.icon],
    ...(spec.permission !== undefined ? { permission: spec.permission } : {}),
  };
}

function itemsForSection(sectionKey: TranslationKey): NavItem[] {
  const items: NavItem[] = [];
  for (const spec of REFERENCE_NAV_SPECS) {
    if (spec.adminOnly || spec.dashboardSectionKey !== sectionKey) {
      continue;
    }
    const item = specToNavItem(spec);
    if (item) {
      items.push(item);
    }
  }
  return items;
}

export const NAV_SECTIONS: NavSection[] = DASHBOARD_SECTION_ORDER.map(
  (titleKey) => ({
    titleKey,
    items:
      titleKey === "nav.section.operations"
        ? [
            ...itemsForSection(titleKey),
            // @strut:gen:web-nav
          ]
        : itemsForSection(titleKey),
  }),
).filter((section) => section.items.length > 0);
