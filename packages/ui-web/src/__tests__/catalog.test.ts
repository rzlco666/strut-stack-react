import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import catalog from "../../catalog.json";
import { sanitizeCsvCell } from "../data-table/csv";

describe("@strut/ui-web catalog & csv", () => {
  test("every filePath in catalog.json exists", () => {
    const pkgRoot = resolve(import.meta.dir, "../..");
    for (const entry of catalog.components) {
      expect(existsSync(resolve(pkgRoot, entry.filePath))).toBe(true);
    }
  });

  test("all primary components in src/index.ts are registered in catalog.json", async () => {
    const indexSrc = await Bun.file(
      resolve(import.meta.dir, "../index.ts"),
    ).text();
    const names = new Set(catalog.components.map((c) => c.name));
    const expected = [
      "StrutLogo",
      "MotionProvider",
      "Button",
      "Input",
      "SearchInput",
      "Card",
      "Badge",
      "Dialog",
      "Sheet",
      "Popover",
      "DropdownMenu",
      "Select",
      "Tooltip",
      "Switch",
      "Checkbox",
      "SegmentedControl",
      "CommandPalette",
      "ThemeSwitcher",
      "AccentPicker",
      "LocaleSwitcher",
      "ToastProvider",
      "SpotlightCard",
      "BentoGrid",
      "BentoCard",
      "TextReveal",
      "AmbientAura",
      "DataTable",
    ];
    for (const name of expected) {
      expect(indexSrc.includes(name)).toBe(true);
      expect(names.has(name)).toBe(true);
    }
  });

  test("sanitizeCsvCell prevents formula injection", () => {
    expect(sanitizeCsvCell("=CMD()")).toBe('"\'=CMD()"');
    expect(sanitizeCsvCell("+1+1")).toBe('"\'+1+1"');
    expect(sanitizeCsvCell("-2")).toBe('"\'-2"');
    expect(sanitizeCsvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');
    expect(sanitizeCsvCell("normal")).toBe('"normal"');
  });
});
