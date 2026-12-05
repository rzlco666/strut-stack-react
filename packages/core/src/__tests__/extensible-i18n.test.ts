import { describe, expect, test } from "bun:test";
import { createI18n } from "../index";

describe("createI18n (extensible i18n)", () => {
  test("merges consumer keys with base Strut keys and interpolates params", () => {
    const i18n = createI18n({
      en: {
        "invoices.title": "Invoices",
        "invoices.count": "{count} invoices",
      },
      id: {
        "invoices.title": "Faktur",
      },
    });

    const tEn = i18n.createTranslator("en");
    const tId = i18n.createTranslator("id");

    // Consumer keys
    expect(tEn("invoices.title")).toBe("Invoices");
    expect(tId("invoices.title")).toBe("Faktur");
    expect(tEn("invoices.count", { count: 3 })).toBe("3 invoices");

    // Consumer key missing in id falls back to app en
    expect(tId("invoices.count", { count: 3 })).toBe("3 invoices");

    // Base Strut keys remain accessible
    expect(tEn("table.selected", { count: 4 })).toBe("4 selected");
    expect(tId("table.selected", { count: 4 })).toBe("4 dipilih");

    // Direct t() helper matches createTranslator()
    expect(i18n.t("id", "invoices.title")).toBe("Faktur");
    expect(i18n.t("id", "table.selected", { count: 2 })).toBe("2 dipilih");
  });

  test("consumer overrides take precedence with app -> base -> en -> key fallback", () => {
    const i18n = createI18n({
      en: {
        "common.save": "Save changes",
        "app.customOnly": "Custom EN only",
      },
      id: {
        "common.save": "Simpan perubahan",
      },
    });

    expect(i18n.t("en", "common.save")).toBe("Save changes");
    expect(i18n.t("id", "common.save")).toBe("Simpan perubahan");
    expect(i18n.t("id", "app.customOnly")).toBe("Custom EN only");

    // When consumer overrides a base key in EN only, ID still uses base ID
    const enOnlyOverride = createI18n({
      en: {
        "common.save": "Persist",
      },
    });
    expect(enOnlyOverride.t("en", "common.save")).toBe("Persist");
    expect(enOnlyOverride.t("id", "common.save")).toBe("Simpan");

    // Unknown runtime keys fall back safely to the raw key
    const tId = i18n.createTranslator("id");
    expect(Reflect.apply(tId, undefined, ["unknown.runtime.key"])).toBe(
      "unknown.runtime.key",
    );
  });

  test("isTranslationKey validates base and consumer keys without prototype leaks", () => {
    const i18n = createI18n({
      en: {
        "billing.plan": "Plan",
      },
    });

    expect(i18n.isTranslationKey("billing.plan")).toBe(true);
    expect(i18n.isTranslationKey("table.selected")).toBe(true);
    expect(i18n.isTranslationKey("billing.unknown")).toBe(false);
    expect(i18n.isTranslationKey("toString")).toBe(false);
    expect(i18n.isTranslationKey("constructor")).toBe(false);
  });

  test("exposes merged en and id dictionaries", () => {
    const i18n = createI18n({
      en: {
        "billing.plan": "Plan",
      },
      id: {
        "billing.plan": "Paket",
      },
    });

    expect(i18n.en["billing.plan"]).toBe("Plan");
    expect(i18n.id["billing.plan"]).toBe("Paket");
    expect(i18n.en["common.save"]).toBe("Save");
    expect(i18n.id["common.save"]).toBe("Simpan");
  });
});
