import { Check } from "@gravity-ui/icons";
import {
  ACCENTS,
  type AccentName,
  accentPalettes,
  DENSITY_SCALES,
  type DensityScale,
  FONT_PAIRINGS,
  type FontPairing,
  GLASS_MODES,
  type GlassIntensity,
  type Locale,
  RADIUS_SCALES,
  type RadiusScale,
  SIDEBAR_COLLAPSIBLES,
  SIDEBAR_SIDES,
  SIDEBAR_VARIANTS,
  SIDEBAR_WIDTHS,
  type SidebarCollapsible,
  type SidebarSide,
  type SidebarVariant,
  type SidebarWidth,
  type ThemeMode,
  type ThemePreset,
} from "@strut/tokens";
import { useId, useState } from "react";
import { cn } from "../../foundation/cn";
import { Button } from "../../primitives/Button";
import { Switch } from "../../primitives/Switch";
import { Tabs } from "../../primitives/Tabs";
import { Textarea } from "../../primitives/Textarea";
import { LocaleSwitcher, ThemeSwitcher } from "../../primitives/ThemeSwitcher";
import { THEME_PRESET_META } from "../theme-presets";

export interface ThemeCustomizerValues {
  theme: ThemeMode;
  preset: ThemePreset;
  accent: AccentName;
  locale: Locale;
  glass: GlassIntensity;
  refraction: boolean;
  pressStretch: boolean;
  radius: RadiusScale;
  density: DensityScale;
  font: FontPairing;
  sidebarVariant: SidebarVariant;
  sidebarSide: SidebarSide;
  sidebarCollapsible: SidebarCollapsible;
  sidebarWidth: SidebarWidth;
  notchBarEnabled: boolean;
}

export interface ThemeCustomizerPanelProps {
  values: ThemeCustomizerValues;
  onChangeTheme: (v: ThemeMode, origin?: { x: number; y: number }) => void;
  onChangePreset: (v: ThemePreset) => void;
  onChangeAccent: (v: AccentName) => void;
  onChangeLocale: (v: Locale) => void;
  onChangeGlass: (v: GlassIntensity) => void;
  onChangeRefraction: (v: boolean) => void;
  onChangePressStretch: (v: boolean) => void;
  onChangeRadius: (v: RadiusScale) => void;
  onChangeDensity: (v: DensityScale) => void;
  onChangeFont: (v: FontPairing) => void;
  onChangeSidebarVariant: (v: SidebarVariant) => void;
  onChangeSidebarSide: (v: SidebarSide) => void;
  onChangeSidebarCollapsible: (v: SidebarCollapsible) => void;
  onChangeSidebarWidth: (v: SidebarWidth) => void;
  onChangeNotchBarEnabled: (v: boolean) => void;
  onCopyCss?: () => void;
  onCopyAgent?: () => void;
  onExportJson?: () => void;
  onImportJson?: (raw: string) => void;
  onReset?: () => void;
  labels?: Partial<Record<string, string>>;
}

function PillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={cn(
            "rounded-control px-2.5 py-1.5 text-meta font-medium capitalize transition-colors",
            value === opt
              ? "bg-primary-bg text-primary-fg shadow-[var(--strut-shadow-button)]"
              : "bg-surface-secondary text-text-secondary hover:text-text-primary",
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export function ThemeCustomizerPanel({
  values,
  onChangeTheme,
  onChangePreset,
  onChangeAccent,
  onChangeLocale,
  onChangeGlass,
  onChangeRefraction,
  onChangePressStretch,
  onChangeRadius,
  onChangeDensity,
  onChangeFont,
  onChangeSidebarVariant,
  onChangeSidebarSide,
  onChangeSidebarCollapsible,
  onChangeSidebarWidth,
  onChangeNotchBarEnabled,
  onCopyCss,
  onCopyAgent,
  onExportJson,
  onImportJson,
  onReset,
  labels = {},
}: ThemeCustomizerPanelProps) {
  const [tab, setTab] = useState<"appearance" | "typography" | "layout">(
    "appearance",
  );
  const refractionId = useId();
  const pressStretchId = useId();
  const notchBarId = useId();
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const L = (k: string, fb: string) => labels[k] ?? fb;

  return (
    <div className="space-y-5">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "appearance", label: L("tabAppearance", "Appearance") },
          { value: "typography", label: L("tabTypography", "Typography") },
          { value: "layout", label: L("tabLayout", "Layout") },
        ]}
      />

      {tab === "appearance" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-meta font-medium text-text-secondary">
              {L("theme", "Theme")}
            </span>
            <ThemeSwitcher value={values.theme} onChange={onChangeTheme} />
          </div>

          <div className="space-y-2">
            <span className="text-meta font-medium text-text-secondary">
              {L("preset", "Theme preset")}
            </span>
            <div className="grid grid-cols-1 gap-2">
              {THEME_PRESET_META.map((p) => {
                const active = values.preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangePreset(p.id)}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-card border p-2.5 text-left transition-colors",
                      active
                        ? "border-accent bg-accent-soft"
                        : "border-border-hairline bg-surface-elevated hover:bg-surface-secondary",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-meta font-semibold text-text-primary">
                        {p.label}
                      </p>
                      <p className="truncate text-[11px] text-text-muted">
                        {p.tagline}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {p.darkSwatches.map((sw) => (
                        <span
                          key={sw}
                          className="h-3.5 w-3.5 rounded-full border border-border-strong"
                          style={{ backgroundColor: sw }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-meta font-medium text-text-secondary">
                {L("accent", "Accent")}
              </p>
              <span className="font-mono text-[11px] text-text-muted">
                {accentPalettes[values.accent].label}
              </span>
            </div>
            <div className="space-y-2 rounded-card border border-border-hairline bg-surface-elevated/60 p-2.5">
              {(["vivid", "editorial", "pastel"] as const).map((grp) => (
                <div
                  key={grp}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="w-14 shrink-0 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                    {grp}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 p-0.5">
                    {ACCENTS.filter((a) => accentPalettes[a].group === grp).map(
                      (acc) => {
                        const active = values.accent === acc;
                        return (
                          <button
                            key={acc}
                            type="button"
                            aria-label={accentPalettes[acc].label}
                            title={accentPalettes[acc].label}
                            data-accent-swatch={acc}
                            onClick={() => onChangeAccent(acc)}
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded-full transition-shadow",
                              active
                                ? "ring-2 ring-text-primary ring-offset-2 ring-offset-overlay"
                                : "opacity-85 hover:opacity-100",
                            )}
                          >
                            {active ? (
                              <Check className="h-3 w-3 text-accent-foreground" />
                            ) : null}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("glass", "Chrome glass")}
            </span>
            <PillGroup
              options={GLASS_MODES}
              value={values.glass}
              onChange={onChangeGlass}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span
              id={refractionId}
              className="text-meta font-medium text-text-secondary"
            >
              {L("refraction", "Optical refraction")}
            </span>
            <Switch
              aria-labelledby={refractionId}
              checked={values.refraction}
              onCheckedChange={onChangeRefraction}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span
              id={pressStretchId}
              className="text-meta font-medium text-text-secondary"
            >
              {L("pressStretch", "Press squash & stretch")}
            </span>
            <Switch
              aria-labelledby={pressStretchId}
              checked={values.pressStretch}
              onCheckedChange={onChangePressStretch}
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("radius", "Corner radius")}
            </span>
            <PillGroup
              options={RADIUS_SCALES}
              value={values.radius}
              onChange={onChangeRadius}
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("density", "Density")}
            </span>
            <PillGroup
              options={DENSITY_SCALES}
              value={values.density}
              onChange={onChangeDensity}
            />
          </div>
        </div>
      ) : null}

      {tab === "typography" ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("fontPairing", "Font pairing")}
            </span>
            <PillGroup
              options={FONT_PAIRINGS}
              value={values.font}
              onChange={onChangeFont}
            />
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-meta font-medium text-text-secondary">
              {L("language", "Language")}
            </span>
            <LocaleSwitcher value={values.locale} onChange={onChangeLocale} />
          </div>
        </div>
      ) : null}

      {tab === "layout" ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("sidebarVariant", "Sidebar style")}
            </span>
            <PillGroup
              options={SIDEBAR_VARIANTS}
              value={values.sidebarVariant}
              onChange={onChangeSidebarVariant}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("sidebarSide", "Sidebar position")}
            </span>
            <PillGroup
              options={SIDEBAR_SIDES}
              value={values.sidebarSide}
              onChange={onChangeSidebarSide}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("sidebarCollapse", "Collapse mode")}
            </span>
            <PillGroup
              options={SIDEBAR_COLLAPSIBLES}
              value={values.sidebarCollapsible}
              onChange={onChangeSidebarCollapsible}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-meta font-medium text-text-secondary">
              {L("sidebarWidth", "Sidebar width")}
            </span>
            <PillGroup
              options={SIDEBAR_WIDTHS}
              value={values.sidebarWidth}
              onChange={onChangeSidebarWidth}
            />
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span
              id={notchBarId}
              className="text-meta font-medium text-text-secondary"
            >
              {L("notchBar", "Bottom notch toolbar")}
            </span>
            <Switch
              aria-labelledby={notchBarId}
              checked={values.notchBarEnabled}
              onCheckedChange={onChangeNotchBarEnabled}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-2 border-t border-border-hairline pt-4">
        <div className="flex flex-wrap gap-2">
          {onCopyCss ? (
            <Button size="sm" variant="secondary" onClick={onCopyCss}>
              {L("copyCss", "Copy CSS")}
            </Button>
          ) : null}
          {onCopyAgent ? (
            <Button size="sm" variant="accent" onClick={onCopyAgent}>
              {L("copyAgent", "Copy for AI")}
            </Button>
          ) : null}
          {onExportJson ? (
            <Button size="sm" variant="ghost" onClick={onExportJson}>
              {L("exportJson", "Export JSON")}
            </Button>
          ) : null}
          {onImportJson ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setImportOpen((v) => !v)}
            >
              {L("importJson", "Import JSON")}
            </Button>
          ) : null}
          {onReset ? (
            <Button size="sm" variant="destructive" onClick={onReset}>
              {L("reset", "Reset")}
            </Button>
          ) : null}
        </div>
        {importOpen && onImportJson ? (
          <div className="space-y-2 pt-1">
            <Textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={L("importPlaceholder", "Paste JSON preferences...")}
              rows={3}
              className="font-mono text-[11px]"
            />
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                onImportJson(importText);
                setImportText("");
                setImportOpen(false);
              }}
            >
              {L("importApply", "Apply JSON")}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
