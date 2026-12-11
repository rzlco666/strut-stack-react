import {
  createTranslator,
  hasPermission,
  REFERENCE_NAV_SPECS,
} from "@strut/core";
import { createStubAdminPageComponent } from "./pages/admin-page-stub";

export {
  AdminPageFrame,
  type AdminPageFrameProps,
} from "./pages/admin-page-frame";

import {
  ADMIN_PAGE_KEYS,
  type AdminNavItem,
  type AdminPageComponent,
  type AdminPageKey,
  type AdminPageOverrides,
  type AdminPageRegistry,
} from "./types";

const stubTranslator = createTranslator("en");

export const DEFAULT_ADMIN_PAGES: Readonly<
  Record<AdminPageKey, AdminPageComponent>
> = Object.fromEntries(
  ADMIN_PAGE_KEYS.map((key) => [key, createStubAdminPageComponent(key)]),
) as Record<AdminPageKey, AdminPageComponent>;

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

export const DEFAULT_ADMIN_NAV_ITEMS: readonly AdminNavItem[] =
  REFERENCE_NAV_SPECS.filter((spec) => !spec.webOnly && spec.adminPath).map(
    (spec) => {
      const item: AdminNavItem = {
        key: spec.key,
        label: stubTranslator(spec.labelKey),
        path: spec.adminPath ?? "/admin",
        section: spec.adminSection,
      };
      if (spec.permission !== undefined) {
        item.permission = spec.permission;
      }
      return item;
    },
  );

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
