import type {
  AccentName,
  DensityScale,
  FontPairing,
  GlassIntensity,
  RadiusScale,
  ThemeMode,
  ThemePreset,
} from "@strut/tokens";

export interface ThemePresetMeta {
  id: ThemePreset;
  label: string;
  tagline: string;
  recommendedAccent: AccentName;
  replaces: string;
  lightSwatches: readonly [string, string, string];
  darkSwatches: readonly [string, string, string];
}

function presetMeta(
  id: ThemePreset,
  label: string,
  tagline: string,
  recommendedAccent: AccentName,
  replaces: string,
  lightSwatches: [string, string, string],
  darkSwatches: [string, string, string],
): ThemePresetMeta {
  return {
    id,
    label,
    tagline,
    recommendedAccent,
    replaces,
    lightSwatches,
    darkSwatches,
  };
}

export const THEME_PRESET_META: readonly ThemePresetMeta[] = [
  presetMeta(
    "strut",
    "Strut Obsidian",
    "Crisp neutral surface + indigo tactile depth",
    "indigo",
    "Raw #FFFFFF / #000000 defaults",
    ["oklch(0.968 0.004 85)", "oklch(0.155 0.018 268)", "oklch(0.51 0.22 268)"],
    [
      "oklch(0.118 0.016 268)",
      "oklch(0.975 0.005 268)",
      "oklch(0.64 0.21 268)",
    ],
  ),
  presetMeta(
    "flexoki",
    "Flexoki Warm",
    "Inky paper (#FFFCF0) & warm charcoal (#100F0F)",
    "orange",
    "Blinding pure white & AI purple-blue",
    ["oklch(0.99 0.016 95)", "oklch(0.176 0.002 17)", "oklch(0.57 0.16 45)"],
    ["oklch(0.165 0.003 45)", "oklch(0.92 0.014 90)", "oklch(0.68 0.16 45)"],
  ),
  presetMeta(
    "stone",
    "Editorial Stone",
    "Low-glare stone paper & earthy semantic tones",
    "sage",
    "Harsh neon primaries on sterile gray",
    ["oklch(0.955 0.008 85)", "oklch(0.22 0.006 80)", "oklch(0.52 0.07 142)"],
    ["oklch(0.16 0.007 80)", "oklch(0.93 0.008 85)", "oklch(0.68 0.08 142)"],
  ),
  presetMeta(
    "pastel",
    "Pastel Mist",
    "Harmonized OKLCH 87.5% pastels with AAA dark ink",
    "lavender",
    "Inconsistent pastel weights & low-contrast text",
    ["oklch(0.98 0.006 270)", "oklch(0.2 0.03 275)", "oklch(0.56 0.16 285)"],
    ["oklch(0.145 0.018 275)", "oklch(0.95 0.015 275)", "oklch(0.76 0.11 285)"],
  ),
  presetMeta(
    "monochrome",
    "Monochrome",
    "High-contrast editorial grayscale & hairline precision",
    "graphite",
    "Decorative color noise & gradient bloat",
    ["oklch(0.985 0 0)", "oklch(0.12 0 0)", "oklch(0.32 0 0)"],
    ["oklch(0.11 0 0)", "oklch(0.97 0 0)", "oklch(0.82 0 0)"],
  ),
];

export interface ThemeExportInput {
  theme: ThemeMode;
  preset: ThemePreset;
  accent: AccentName;
  glass: GlassIntensity;
  refraction: boolean;
  pressStretch: boolean;
  radius: RadiusScale;
  density: DensityScale;
  font: FontPairing;
}

export function buildCssVariablesExport(prefs: ThemeExportInput): string {
  return [
    "/* Strut Stack Active Theme Attributes */",
    `<html data-theme="${prefs.theme}" data-preset="${prefs.preset}" data-accent="${prefs.accent}" data-glass="${prefs.glass}" data-refraction="${prefs.refraction ? "on" : "off"}" data-stretch="${prefs.pressStretch ? "on" : "off"}" data-radius="${prefs.radius}" data-density="${prefs.density}" data-font="${prefs.font}">`,
  ].join("\n");
}

export function buildAgentThemePrompt(prefs: ThemeExportInput): string {
  const presetMetaEntry =
    THEME_PRESET_META.find((p) => p.id === prefs.preset) ??
    THEME_PRESET_META[0];
  return [
    "Strut Stack Design Contract:",
    `- Preset: ${presetMetaEntry?.label ?? prefs.preset} (${presetMetaEntry?.tagline ?? ""})`,
    `- Mode: ${prefs.theme} | Accent: ${prefs.accent} | Font: ${prefs.font}`,
    `- Surface Policy: Solid Tactile content + ${prefs.glass} floating chrome (refraction=${prefs.refraction ? "on" : "off"}, stretch=${prefs.pressStretch ? "on" : "off"})`,
    `- Geometry: radius=${prefs.radius}, density=${prefs.density}`,
    `- Rules: Zero hardcoded hex; semantic --strut-* tokens only; Sentence case UI copy; ${presetMetaEntry?.replaces ?? "No generic AI slop"}.`,
  ].join("\n");
}
