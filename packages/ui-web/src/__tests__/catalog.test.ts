import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import catalog from "../../catalog.json";
import { sanitizeCsvCell } from "../data-table/csv";
import { StrutLogo } from "../foundation/StrutLogo";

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
      "BentoGrid",
      "BentoCard",
      "TextReveal",
      "DataTable",
      "LiquidGlass",
      "NotchToolbar",
      "StatusIsland",
      "DitherBackground",
      "DotMatrixLoader",
      "ColorSpecimenCard",
      "OpticalLens",
      "ThemeCustomizerPanel",
      "Spinner",
      "Modal",
      "Drawer",
      "TimePicker",
      "ColorPicker",
      "PasswordInput",
      "TagInput",
      "Toggle",
      "Collapsible",
      "Meter",
      "Toolbar",
      "TabBar",
      "Pagination",
      "CodeBlock",
      "PromptInput",
      "StreamingText",
      "ThinkingIndicator",
      "CitationChip",
      "ChatMessage",
      "ToolCallCard",
      "PromptSuggestions",
      "ConfidenceMeter",
      "Rating",
      "CurrencyInput",
      "PhoneInput",
      "RangeSlider",
      "StatRing",
      "Sparkline",
      "Banner",
      "Carousel",
      "CalendarGrid",
      "ResizableSplit",
      "ShortcutList",
      "ActionBar",
      "Blockquote",
      "Callout",
      "InlineCode",
      "MarkHighlight",
      "ProseContainer",
      "ChangelogEntry",
      "DefinitionList",
      "FigureCaption",
      "FootnoteRef",
      "ReadingTime",
      "UptimeStrip",
      "LatencyBadge",
      "QuotaMeter",
      "PulseDot",
      "SeverityPill",
      "LogLine",
      "HealthGrid",
      "MetricDelta",
      "HeatmapRow",
      "AuditRow",
      "PinGrid",
      "CronInput",
      "UrlInput",
      "SlugInput",
      "SecretField",
      "StepperInput",
      "ChipSelect",
      "DurationInput",
      "CreditCardInput",
      "BrowserFrame",
      "DeviceMockup",
      "GlassCard",
      "InsetPanel",
      "SectionHeader",
      "AspectBox",
      "DividerWithAction",
      "FloatingDock",
      "RibbonBanner",
      "PricingTierCard",
      "UsageSummaryCard",
      "InvoiceRow",
      "WorkspaceBadge",
      "MemberRow",
      "PresenceStack",
      "CommentThread",
      "ReactionBar",
      "ChecklistCard",
    ];
    expect(catalog.components.length).toBeGreaterThanOrEqual(150);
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

  test("StrutLogo defaults aria-label to Strut Stack and accepts brandName", () => {
    const defaultEl = StrutLogo({});
    expect(defaultEl.props["aria-label"]).toBe("Strut Stack");
    const customEl = StrutLogo({ brandName: "Acme Corp" });
    expect(customEl.props["aria-label"]).toBe("Acme Corp");
  });
});
