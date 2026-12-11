import { describe, expect, test } from "bun:test";
import { resolveErrorMessage, StrutHttpError } from "../hooks/fetch-client";
import {
  buildTenantSystemRoles,
  createPreferencesStore,
  createTranslator,
  en,
  formatCurrencyUSD,
  hasPermission,
  id,
  isTranslationKey,
  PREFERENCE_KEYS,
  RecordsQuerySchema,
  resolveEffectivePermissions,
  TENANT_ROLE_TEMPLATES,
} from "../index";
import { RecordsQuerySchema as RecordsQuerySchemaSubpath } from "../schemas/index";
import {
  UpdatePersonalNavOverrideSchema,
  UpdateWorkspaceNavConfigSchema,
} from "../schemas/navigation";
import { REFERENCE_NAV_SPECS } from "../schemas/reference-nav";

describe("@strut/core", () => {
  test("resolveErrorMessage uses API message for NOT_FOUND", () => {
    const t = (key: keyof typeof en) => en[key];
    expect(
      resolveErrorMessage(
        new StrutHttpError(404, "NOT_FOUND", "Record not found"),
        t,
      ),
    ).toBe("Record not found");
  });

  test("schemas subpath matches root export", () => {
    expect(RecordsQuerySchemaSubpath).toBe(RecordsQuerySchema);
  });

  test("UpdateWorkspaceNavConfigSchema is fields-only (no client metadata)", () => {
    const parsed = UpdateWorkspaceNavConfigSchema.safeParse({
      version: 1,
      sections: [],
      updatedAt: "2026-01-01T00:00:00.000Z",
      updatedBy: "usr_evil",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ version: 1, sections: [] });
    }
  });

  test("UpdatePersonalNavOverrideSchema rejects noop PUT body", () => {
    expect(UpdatePersonalNavOverrideSchema.safeParse({}).success).toBe(false);
    expect(
      UpdatePersonalNavOverrideSchema.safeParse({
        updatedAt: "2026-01-01T00:00:00.000Z",
      }).success,
    ).toBe(false);
    expect(
      UpdatePersonalNavOverrideSchema.safeParse({ pinnedIds: ["nav_home"] })
        .success,
    ).toBe(true);
  });

  test("100% i18n key parity between en and id", () => {
    const enKeys = Object.keys(en).sort();
    const idKeys = Object.keys(id).sort();
    expect(enKeys).toEqual(idKeys);
  });

  test("translator interpolates params and formatCurrencyUSD stays USD", () => {
    const t = createTranslator("id");
    expect(t("table.selected", { count: 4 })).toBe("4 dipilih");
    expect(formatCurrencyUSD(125000, "en")).toBe("$1,250.00");
    expect(formatCurrencyUSD(125000, "id")).toContain("1.250,00");
  });

  test("RBAC resolves direct + group permissions and wildcard", () => {
    const effective = resolveEffectivePermissions(
      ["records:read"],
      ["records:create", "groups:read"],
    );
    expect(effective).toEqual([
      "groups:read",
      "records:create",
      "records:read",
    ]);
    expect(hasPermission(effective, "records:create")).toBe(true);
    expect(hasPermission(effective, "records:delete")).toBe(false);
    expect(hasPermission(["*:*"], "users:manage")).toBe(true);
  });

  test("RecordsQuerySchema falls back cleanly on invalid values", () => {
    const parsed = RecordsQuerySchema.parse({
      sort: "evil.drop,title.asc",
      status: "active,unknown",
    });
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(15);
    expect(RecordsQuerySchema.safeParse({ pageSize: "999" }).success).toBe(
      false,
    );
    expect(RecordsQuerySchema.safeParse({ status: "bogus" }).success).toBe(
      false,
    );
    expect(RecordsQuerySchema.safeParse({ sort: "evil.drop" }).success).toBe(
      false,
    );
    expect(parsed.sort).toEqual(["title.asc"]);
    expect(parsed.status).toEqual(["active"]);
    expect(RecordsQuerySchema.safeParse({ page: "-5" }).success).toBe(false);
    expect(RecordsQuerySchema.safeParse({ page: "abc" }).success).toBe(false);
    expect(
      RecordsQuerySchema.safeParse({ dateFrom: "not-a-date" }).success,
    ).toBe(false);
    expect(RecordsQuerySchema.safeParse({ dateTo: "2026-02-30" }).success).toBe(
      false,
    );

    const arrSort = RecordsQuerySchema.parse({
      sort: ["code.asc", "title.desc"],
    });
    expect(arrSort.sort).toEqual(["code.asc", "title.desc"]);

    expect(
      "workspaceId" in
        RecordsQuerySchema.parse({ workspaceId: "ws_nova", page: "1" }),
    ).toBe(false);
  });

  test("createPreferencesStore uses injected storage adapter", () => {
    const mem = new Map<string, string>();
    const store = createPreferencesStore({
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v),
    });
    expect(store.getState().theme).toBe("dark");
    store.getState().setTheme("dark");
    store.getState().setLocale("id");
    store.getState().setPreset("flexoki");
    store.getState().setSidebarVariant("inset");
    expect(mem.get(PREFERENCE_KEYS.theme)).toBe("dark");
    expect(mem.get(PREFERENCE_KEYS.locale)).toBe("id");
    expect(store.getState().preset).toBe("flexoki");
    expect(store.getState().sidebarVariant).toBe("inset");
    store.getState().applyPreferencesSnapshot({
      preset: "stone",
      radius: "invalid-value",
      refraction: false,
    });
    expect(store.getState().preset).toBe("stone");
    expect(store.getState().radius).toBe("crisp");
    expect(store.getState().refraction).toBe(false);
    store.getState().resetPreferences();
    expect(store.getState().preset).toBe("strut");
  });

  test("translator handles bulkComplete and unknown keys safely", () => {
    const tEn = createTranslator("en");
    const tId = createTranslator("id");
    expect(
      tEn("notifications.bulkComplete", { action: "delete", count: 1 }),
    ).toBe("Bulk delete completed (1 records)");
    expect(
      tId("notifications.bulkComplete", { action: "delete", count: 1 }),
    ).toBe("Aksi massal delete selesai (1 rekaman)");
    expect(isTranslationKey("notifications.unknown")).toBe(false);
    expect(isTranslationKey("toString")).toBe(false);
    expect(
      Reflect.apply(tEn, undefined, ["notifications.unknown", { count: 1 }]),
    ).toBe("notifications.unknown");
  });

  test("reference nav specs stay tenant-dashboard aligned", () => {
    const keys = new Set(REFERENCE_NAV_SPECS.map((spec) => spec.key));
    expect(keys.size).toBe(REFERENCE_NAV_SPECS.length);
    for (const spec of REFERENCE_NAV_SPECS) {
      if (spec.dashboardPath) {
        expect(spec.dashboardPath.startsWith("/dashboard")).toBe(true);
      }
      if (spec.adminPath) {
        expect(spec.adminPath.startsWith("/admin")).toBe(true);
      }
      if (spec.webOnly && spec.adminOnly) {
        throw new Error(`invalid nav spec: ${spec.key}`);
      }
    }
    expect(REFERENCE_NAV_SPECS.some((spec) => spec.key === "records")).toBe(
      true,
    );
    expect(
      REFERENCE_NAV_SPECS.some(
        (spec) => spec.key === "analytics" && spec.adminOnly,
      ),
    ).toBe(true);
  });

  test("tenant system role templates match expected permission sets", () => {
    const manager = TENANT_ROLE_TEMPLATES.find((t) => t.slug === "manager");
    const member = TENANT_ROLE_TEMPLATES.find((t) => t.slug === "member");
    expect(manager?.permissions).toEqual([
      "records:read",
      "records:create",
      "records:update",
      "records:delete",
      "users:read",
      "groups:read",
      "audit:read",
      "settings:read",
      "notifications:read",
      "notifications:manage",
      "profile:manage",
      "workspaces:read",
      "approvals:read",
      "approvals:create",
      "approvals:decide",
      "webhooks:read",
    ]);
    expect(member?.permissions).toEqual([
      "records:read",
      "records:create",
      "records:update",
      "notifications:read",
      "notifications:manage",
      "profile:manage",
      "workspaces:read",
      "approvals:read",
      "approvals:create",
    ]);
    expect(buildTenantSystemRoles("ws_demo").map((r) => r.id)).toEqual([
      "role_demo_tenant_admin",
      "role_demo_manager",
      "role_demo_member",
    ]);
  });
});
