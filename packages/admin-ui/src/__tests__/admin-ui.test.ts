import { describe, expect, it } from "bun:test";
import {
  ADMIN_PAGE_KEYS,
  type AdminNavItem,
  type AdminPageComponent,
  AdminPageFrame,
  composeAdminNav,
  createAdminPageRegistry,
  DEFAULT_ADMIN_NAV_ITEMS,
  DEFAULT_ADMIN_PAGES,
  filterAdminNavByPermissions,
  StrutAdminShell,
} from "../index";

const CustomUsersPage: AdminPageComponent = () => null;

describe("@strut/admin-ui", () => {
  it("exports shell, frame, defaults, and registry helpers", () => {
    expect(typeof StrutAdminShell).toBe("function");
    expect(typeof AdminPageFrame).toBe("function");
    expect(typeof createAdminPageRegistry).toBe("function");
    expect(typeof composeAdminNav).toBe("function");
    expect(typeof filterAdminNavByPermissions).toBe("function");
    expect(ADMIN_PAGE_KEYS.length).toBe(12);
    expect(DEFAULT_ADMIN_NAV_ITEMS.length).toBe(12);
  });

  it("resolves default pages and tracks single-page overrides", () => {
    const registry = createAdminPageRegistry(DEFAULT_ADMIN_PAGES, {
      users: CustomUsersPage,
    });

    expect(registry.listKeys()).toEqual(ADMIN_PAGE_KEYS);
    expect(registry.hasOverride("users")).toBe(true);
    expect(registry.hasOverride("overview")).toBe(false);
    expect(registry.overriddenKeys()).toEqual(["users"]);
    expect(registry.getPage("users")).toBe(CustomUsersPage);
    expect(registry.pages.users).toBe(CustomUsersPage);
    expect(registry.getPage("overview")).toBe(DEFAULT_ADMIN_PAGES.overview);
  });

  it("uses DEFAULT_ADMIN_PAGES when defaults argument is omitted", () => {
    const registry = createAdminPageRegistry();
    expect(registry.listKeys().length).toBe(12);
    expect(registry.overriddenKeys()).toEqual([]);
    for (const key of ADMIN_PAGE_KEYS) {
      expect(registry.hasOverride(key)).toBe(false);
      expect(registry.getPage(key)).toBe(DEFAULT_ADMIN_PAGES[key]);
    }
  });

  it("composes custom nav items, overrides matching keys, and hides keys", () => {
    const customItems: AdminNavItem[] = [
      {
        key: "users",
        label: "Team members",
        path: "/admin/team",
        section: "Governance",
        permission: "users:read",
      },
      {
        key: "billing",
        label: "Billing",
        path: "/admin/billing",
        section: "Platform",
        permission: "billing:read",
      },
    ];

    const composed = composeAdminNav(DEFAULT_ADMIN_NAV_ITEMS, customItems, [
      "webhooks",
      "approvals",
    ]);

    expect(composed.some((item) => item.key === "webhooks")).toBe(false);
    expect(composed.some((item) => item.key === "approvals")).toBe(false);
    expect(composed.find((item) => item.key === "users")?.label).toBe(
      "Team members",
    );
    expect(composed.find((item) => item.key === "billing")?.path).toBe(
      "/admin/billing",
    );
  });

  it("filters nav items by permissions using @strut/core RBAC rules", () => {
    const restricted = filterAdminNavByPermissions(DEFAULT_ADMIN_NAV_ITEMS, [
      "users:read",
    ]);
    const keys = restricted.map((item) => item.key);
    expect(keys).toContain("overview");
    expect(keys).toContain("profile");
    expect(keys).toContain("users");
    expect(keys).not.toContain("rbac");
    expect(keys).not.toContain("audit");

    const wildcard = filterAdminNavByPermissions(DEFAULT_ADMIN_NAV_ITEMS, [
      "*:*",
    ]);
    expect(wildcard.length).toBe(DEFAULT_ADMIN_NAV_ITEMS.length);
  });
});
