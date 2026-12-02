import type {
  AccentName,
  DensityScale,
  FontPairing,
  GlassIntensity,
  RadiusScale,
  ThemeMode,
  ThemePreset,
} from "./colors";

export interface ThemePresetMeta {
  id: ThemePreset;
  label: string;
  tagline: string;
  recommendedAccent: AccentName;
  replaces: string;
  lightSwatches: readonly [string, string, string];
  darkSwatches: readonly [string, string, string];
}

export const THEME_PRESET_META: readonly ThemePresetMeta[] = [
  {
    id: "strut",
    label: "Strut Obsidian",
    tagline: "Crisp neutral surface + indigo tactile depth",
    recommendedAccent: "indigo",
    replaces: "Raw #FFFFFF / #000000 defaults",
    lightSwatches: [
      "oklch(0.968 0.004 85)",
      "oklch(0.155 0.018 268)",
      "oklch(0.51 0.22 268)",
    ],
    darkSwatches: [
      "oklch(0.118 0.016 268)",
      "oklch(0.975 0.005 268)",
      "oklch(0.64 0.21 268)",
    ],
  },
  {
    id: "flexoki",
    label: "Flexoki Warm",
    tagline: "Inky paper (#FFFCF0) & warm charcoal (#100F0F)",
    recommendedAccent: "orange",
    replaces: "Blinding pure white & AI purple-blue",
    lightSwatches: [
      "oklch(0.99 0.016 95)",
      "oklch(0.176 0.002 17)",
      "oklch(0.57 0.16 45)",
    ],
    darkSwatches: [
      "oklch(0.165 0.003 45)",
      "oklch(0.92 0.014 90)",
      "oklch(0.68 0.16 45)",
    ],
  },
  {
    id: "stone",
    label: "Editorial Stone",
    tagline: "Low-glare stone paper & earthy semantic tones",
    recommendedAccent: "sage",
    replaces: "Harsh neon primaries on sterile gray",
    lightSwatches: [
      "oklch(0.955 0.008 85)",
      "oklch(0.22 0.006 80)",
      "oklch(0.52 0.07 142)",
    ],
    darkSwatches: [
      "oklch(0.16 0.007 80)",
      "oklch(0.93 0.008 85)",
      "oklch(0.68 0.08 142)",
    ],
  },
  {
    id: "pastel",
    label: "Pastel Mist",
    tagline: "Harmonized OKLCH 87.5% pastels with AAA dark ink",
    recommendedAccent: "lavender",
    replaces: "Inconsistent pastel weights & low-contrast text",
    lightSwatches: [
      "oklch(0.98 0.006 270)",
      "oklch(0.2 0.03 275)",
      "oklch(0.56 0.16 285)",
    ],
    darkSwatches: [
      "oklch(0.145 0.018 275)",
      "oklch(0.95 0.015 275)",
      "oklch(0.76 0.11 285)",
    ],
  },
  {
    id: "monochrome",
    label: "Monochrome",
    tagline: "High-contrast editorial grayscale & hairline precision",
    recommendedAccent: "graphite",
    replaces: "Decorative color noise & gradient bloat",
    lightSwatches: ["oklch(0.985 0 0)", "oklch(0.12 0 0)", "oklch(0.32 0 0)"],
    darkSwatches: ["oklch(0.11 0 0)", "oklch(0.97 0 0)", "oklch(0.82 0 0)"],
  },
];

export interface ColorSpecimen {
  id: string;
  role: string;
  name: string;
  token: string;
  hexLight: string;
  hexDark: string;
  oklch: string;
  contrastLight: string;
  contrastDark: string;
  replaces: string;
  ramp: readonly string[];
}

export const COLOR_SPECIMENS: readonly ColorSpecimen[] = [
  {
    id: "paper",
    role: "LIGHT BASE",
    name: "Flexoki Paper",
    token: "--strut-surface",
    hexLight: "#FFFCF0",
    hexDark: "#100F0F",
    oklch: "99.0% 0.016 95°",
    contrastLight: "18.4:1 AAA",
    contrastDark: "16.2:1 AAA",
    replaces: "Avoid #FFFFFF & #000000",
    ramp: [
      "oklch(0.99 0.016 95)",
      "oklch(0.95 0.014 92)",
      "oklch(0.86 0.012 90)",
      "oklch(0.68 0.01 85)",
      "oklch(0.45 0.008 75)",
      "oklch(0.24 0.005 55)",
      "oklch(0.165 0.003 45)",
    ],
  },
  {
    id: "stone",
    role: "EDITORIAL",
    name: "Warm Stone",
    token: "--strut-surface-secondary",
    hexLight: "#F3F1EC",
    hexDark: "#1F1E1C",
    oklch: "95.5% 0.008 85°",
    contrastLight: "14.8:1 AAA",
    contrastDark: "13.1:1 AAA",
    replaces: "Avoid cold #F3F4F6 Tailwind gray",
    ramp: [
      "oklch(0.96 0.007 85)",
      "oklch(0.9 0.009 85)",
      "oklch(0.78 0.01 82)",
      "oklch(0.6 0.01 80)",
      "oklch(0.42 0.008 78)",
      "oklch(0.26 0.007 78)",
      "oklch(0.16 0.007 80)",
    ],
  },
  {
    id: "sage",
    role: "SUCCESS",
    name: "Earthy Sage",
    token: "--strut-accent",
    hexLight: "#557052",
    hexDark: "#7DA179",
    oklch: "60.3% 0.057 142°",
    contrastLight: "5.4:1 AA",
    contrastDark: "7.2:1 AAA",
    replaces: "Avoid neon #22C55E green",
    ramp: [
      "oklch(0.94 0.03 142)",
      "oklch(0.86 0.05 142)",
      "oklch(0.74 0.065 142)",
      "oklch(0.6 0.065 142)",
      "oklch(0.5 0.065 142)",
      "oklch(0.38 0.05 142)",
      "oklch(0.24 0.035 142)",
    ],
  },
  {
    id: "coral",
    role: "ACCENT",
    name: "Terracotta Coral",
    token: "--strut-accent",
    hexLight: "#D4563B",
    hexDark: "#E6735A",
    oklch: "65.7% 0.161 34°",
    contrastLight: "4.6:1 AA",
    contrastDark: "6.4:1 AA",
    replaces: "Avoid raw #EF4444 / AI purple",
    ramp: [
      "oklch(0.94 0.04 34)",
      "oklch(0.85 0.09 34)",
      "oklch(0.74 0.14 34)",
      "oklch(0.64 0.17 34)",
      "oklch(0.54 0.17 34)",
      "oklch(0.42 0.13 34)",
      "oklch(0.28 0.08 34)",
    ],
  },
  {
    id: "lavender",
    role: "PASTEL",
    name: "Lavender Haze",
    token: "--strut-accent",
    hexLight: "#6952B8",
    hexDark: "#D8C9FF",
    oklch: "87.5% 0.066 285°",
    contrastLight: "5.9:1 AA",
    contrastDark: "12.9:1 AAA",
    replaces: "Avoid low-contrast pastel on white",
    ramp: [
      "oklch(0.95 0.03 285)",
      "oklch(0.875 0.066 285)",
      "oklch(0.76 0.11 285)",
      "oklch(0.62 0.15 285)",
      "oklch(0.51 0.17 285)",
      "oklch(0.38 0.14 285)",
      "oklch(0.22 0.08 285)",
    ],
  },
  {
    id: "ink",
    role: "DARK BASE",
    name: "Flexoki Ink",
    token: "--strut-text-primary",
    hexLight: "#100F0F",
    hexDark: "#CECDC3",
    oklch: "17.6% 0.002 17°",
    contrastLight: "18.4:1 AAA",
    contrastDark: "12.6:1 AAA",
    replaces: "Avoid harsh #000000 pure black",
    ramp: [
      "oklch(0.92 0.008 90)",
      "oklch(0.76 0.008 85)",
      "oklch(0.58 0.006 70)",
      "oklch(0.42 0.005 55)",
      "oklch(0.28 0.004 45)",
      "oklch(0.2 0.003 30)",
      "oklch(0.165 0.003 30)",
    ],
  },
  {
    id: "indigo",
    role: "PRIMARY",
    name: "Strut Indigo",
    token: "--strut-accent",
    hexLight: "#4F46E5",
    hexDark: "#6366F1",
    oklch: "51.0% 0.220 268°",
    contrastLight: "6.3:1 AA",
    contrastDark: "5.8:1 AA",
    replaces: "Avoid uncalibrated AI neon violet",
    ramp: [
      "oklch(0.94 0.04 268)",
      "oklch(0.84 0.09 268)",
      "oklch(0.72 0.16 268)",
      "oklch(0.64 0.21 268)",
      "oklch(0.51 0.22 268)",
      "oklch(0.38 0.17 268)",
      "oklch(0.24 0.1 268)",
    ],
  },
  {
    id: "sky",
    role: "INFO",
    name: "Cerulean Sky",
    token: "--strut-info",
    hexLight: "#2D6EA3",
    hexDark: "#8CC4F8",
    oklch: "64.0% 0.108 244°",
    contrastLight: "5.2:1 AA",
    contrastDark: "10.8:1 AAA",
    replaces: "Avoid oversaturated #00FFFF cyan",
    ramp: [
      "oklch(0.95 0.03 236)",
      "oklch(0.875 0.066 236)",
      "oklch(0.78 0.1 236)",
      "oklch(0.64 0.11 240)",
      "oklch(0.53 0.13 236)",
      "oklch(0.39 0.1 236)",
      "oklch(0.24 0.06 236)",
    ],
  },
  {
    id: "amber",
    role: "WARNING",
    name: "Golden Amber",
    token: "--strut-warning",
    hexLight: "#AD7A01",
    hexDark: "#D9A226",
    oklch: "75.4% 0.137 76°",
    contrastLight: "4.7:1 AA",
    contrastDark: "9.4:1 AAA",
    replaces: "Avoid unreadable #FFFF00 yellow",
    ramp: [
      "oklch(0.95 0.04 76)",
      "oklch(0.87 0.09 76)",
      "oklch(0.78 0.13 76)",
      "oklch(0.72 0.14 76)",
      "oklch(0.58 0.14 76)",
      "oklch(0.44 0.11 76)",
      "oklch(0.28 0.07 76)",
    ],
  },
  {
    id: "rose",
    role: "BLUSH",
    name: "Rose Blush",
    token: "--strut-accent",
    hexLight: "#A83864",
    hexDark: "#F29EC0",
    oklch: "87.5% 0.066 355°",
    contrastLight: "5.8:1 AA",
    contrastDark: "10.2:1 AAA",
    replaces: "Avoid hot pink #FF007F",
    ramp: [
      "oklch(0.95 0.03 355)",
      "oklch(0.875 0.066 355)",
      "oklch(0.78 0.11 355)",
      "oklch(0.65 0.15 355)",
      "oklch(0.54 0.17 355)",
      "oklch(0.4 0.13 355)",
      "oklch(0.25 0.08 355)",
    ],
  },
];

export interface TypographySpecimen {
  pairing: FontPairing;
  label: string;
  role: string;
  fontName: string;
  displayFontName: string;
  monoFontName: string;
  designer: string;
  license: string;
  standInFor: string;
  cssVar: string;
}

export const TYPOGRAPHY_SPECIMENS: readonly TypographySpecimen[] = [
  {
    pairing: "geist",
    label: "Geist + Instrument Serif",
    role: "DEFAULT UI",
    fontName: "Geist Variable",
    displayFontName: "Instrument Serif",
    monoFontName: "Geist Mono",
    designer: "Vercel + Basement",
    license: "OFL 1.1",
    standInFor: "Vercel / Linear precision UI",
    cssVar: "--font-sans",
  },
  {
    pairing: "editorial",
    label: "Inter + Source Serif 4",
    role: "EDITORIAL",
    fontName: "Inter Variable",
    displayFontName: "Source Serif 4",
    monoFontName: "JetBrains Mono",
    designer: "Rasmus Andersson / Adobe",
    license: "OFL 1.1",
    standInFor: "Anthropic Serif & Inter",
    cssVar: "--font-display",
  },
  {
    pairing: "geometric",
    label: "Outfit Geometric",
    role: "GEOMETRIC",
    fontName: "Outfit Variable",
    displayFontName: "Outfit Variable",
    monoFontName: "Geist Mono",
    designer: "Rodrigo Fuenzalida",
    license: "OFL 1.1",
    standInFor: "Google Sans Flex / Mistral",
    cssVar: "--font-sans",
  },
  {
    pairing: "technical",
    label: "Inter Tight + JetBrains",
    role: "TECHNICAL",
    fontName: "Inter Tight Variable",
    displayFontName: "Inter Tight Variable",
    monoFontName: "JetBrains Mono",
    designer: "Rasmus Andersson / JetBrains",
    license: "OFL 1.1",
    standInFor: "Cursor Gothic & Midjourney",
    cssVar: "--font-mono",
  },
];

export interface GradientPreset {
  id: string;
  name: string;
  mood: string;
  className: string;
  stops: readonly { pos: string; hex: string; oklch: string }[];
}

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: "midnight-bloom",
    name: "Midnight Bloom",
    mood: "COOL",
    className: "strut-gradient-midnight",
    stops: [
      { pos: "0%", hex: "#0F172A", oklch: "oklch(0.2 0.04 265)" },
      { pos: "25%", hex: "#1E2952", oklch: "oklch(0.29 0.09 268)" },
      { pos: "50%", hex: "#3B429F", oklch: "oklch(0.42 0.16 272)" },
      { pos: "75%", hex: "#6D5BD0", oklch: "oklch(0.55 0.18 285)" },
      { pos: "100%", hex: "#C4B5FD", oklch: "oklch(0.81 0.1 290)" },
    ],
  },
  {
    id: "matcha-latte",
    name: "Matcha Latte",
    mood: "EARTHY",
    className: "strut-gradient-matcha",
    stops: [
      { pos: "0%", hex: "#F7F4EA", oklch: "oklch(0.96 0.015 92)" },
      { pos: "25%", hex: "#DDE5C7", oklch: "oklch(0.9 0.045 118)" },
      { pos: "50%", hex: "#A7C18E", oklch: "oklch(0.77 0.08 132)" },
      { pos: "75%", hex: "#6E8F64", oklch: "oklch(0.6 0.075 140)" },
      { pos: "100%", hex: "#2F4531", oklch: "oklch(0.36 0.045 145)" },
    ],
  },
  {
    id: "coral-reef",
    name: "Coral Reef",
    mood: "WARM",
    className: "strut-gradient-coral",
    stops: [
      { pos: "0%", hex: "#FFF5EB", oklch: "oklch(0.97 0.015 65)" },
      { pos: "25%", hex: "#FCD5B5", oklch: "oklch(0.88 0.07 52)" },
      { pos: "50%", hex: "#F29877", oklch: "oklch(0.75 0.12 38)" },
      { pos: "75%", hex: "#D4563B", oklch: "oklch(0.59 0.16 32)" },
      { pos: "100%", hex: "#6B241C", oklch: "oklch(0.35 0.1 28)" },
    ],
  },
  {
    id: "deep-ocean",
    name: "Deep Ocean",
    mood: "FRESH",
    className: "strut-gradient-ocean",
    stops: [
      { pos: "0%", hex: "#081C24", oklch: "oklch(0.2 0.04 220)" },
      { pos: "25%", hex: "#0F3D4C", oklch: "oklch(0.34 0.07 215)" },
      { pos: "50%", hex: "#1B6B7D", oklch: "oklch(0.49 0.09 208)" },
      { pos: "75%", hex: "#4BA3B5", oklch: "oklch(0.68 0.09 205)" },
      { pos: "100%", hex: "#BCE3EA", oklch: "oklch(0.89 0.04 202)" },
    ],
  },
];

export const ANTI_SLOP_RULES = [
  {
    title: "Colour",
    rule: "Never use raw #FFFFFF, #000000, or uncalibrated AI purple-blue gradients. Use semantic --strut-* OKLCH tokens.",
  },
  {
    title: "Contrast",
    rule: "Every surface + text pair must meet WCAG AA (4.5:1) or AAA (7:1+). Pastel accents always pair with 900-shade ink.",
  },
  {
    title: "Type",
    rule: "Max 2 font families per view. Sentence case on all headings, tabs, buttons, and labels. Tabular numerals on metrics.",
  },
  {
    title: "Layers",
    rule: "Solid Tactile surfaces for content/tables/forms; Liquid Glass Optics strictly on floating navigation & control chrome.",
  },
] as const;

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
  const presetMeta =
    THEME_PRESET_META.find((p) => p.id === prefs.preset) ??
    THEME_PRESET_META[0];
  return [
    `Strut Stack Design Contract:`,
    `- Preset: ${presetMeta?.label ?? prefs.preset} (${presetMeta?.tagline ?? ""})`,
    `- Mode: ${prefs.theme} | Accent: ${prefs.accent} | Font: ${prefs.font}`,
    `- Surface Policy: Solid Tactile content + ${prefs.glass} floating chrome (refraction=${prefs.refraction ? "on" : "off"}, stretch=${prefs.pressStretch ? "on" : "off"})`,
    `- Geometry: radius=${prefs.radius}, density=${prefs.density}`,
    `- Rules: Zero hardcoded hex; semantic --strut-* tokens only; Sentence case UI copy; ${presetMeta?.replaces ?? "No generic AI slop"}.`,
  ].join("\n");
}
