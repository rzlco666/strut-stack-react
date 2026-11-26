import { describe, expect, test } from "bun:test";
import {
  createPreferencesStore,
  createTranslator,
  en,
  formatCurrencyUSD,
  hasPermission,
  id,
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
    expect(store.getState().theme).toBe("system");
    store.getState().setTheme("dark");
    store.getState().setLocale("id");
    expect(mem.get(PREFERENCE_KEYS.theme)).toBe("dark");
    expect(mem.get(PREFERENCE_KEYS.locale)).toBe("id");
  });
});
