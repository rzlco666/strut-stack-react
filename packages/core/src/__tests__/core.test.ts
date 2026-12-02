import { describe, expect, test } from "bun:test";
import {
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
} from "../index";

describe("@strut/core", () => {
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
      page: "-5",
      pageSize: "999",
      sort: "evil.drop,title.asc",
      status: "active,unknown",
      dateFrom: "not-a-date",
    });
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(15);
    expect(parsed.sort).toEqual(["title.asc"]);
    expect(parsed.status).toEqual(["active"]);
    expect(parsed.dateFrom).toBeUndefined();

    const arrSort = RecordsQuerySchema.parse({
      sort: ["code.asc", "title.desc"],
    });
    expect(arrSort.sort).toEqual(["code.asc", "title.desc"]);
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
    expect(
      Reflect.apply(tEn, undefined, ["notifications.unknown", { count: 1 }]),
    ).toBe("notifications.unknown");
  });
});
