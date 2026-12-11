export const STORAGE_KEYS = {
  theme: "strut-theme-v2",
  preset: "strut-preset",
  accent: "strut-accent",
  locale: "strut-locale",
  glass: "strut-glass",
  refraction: "strut-refraction",
  stretch: "strut-stretch",
  radius: "strut-radius",
  density: "strut-density",
  font: "strut-font",
} as const;

export const THEMES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEMES)[number];

export const THEME_PRESETS = [
  "strut",
  "flexoki",
  "stone",
  "pastel",
  "monochrome",
] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];

export const GLASS_MODES = ["solid", "subtle", "liquid", "spatial"] as const;
export type GlassIntensity = (typeof GLASS_MODES)[number];

export const ACCENTS = [
  "indigo",
  "blue",
  "emerald",
  "orange",
  "graphite",
  "coral",
  "sage",
  "amber",
  "lavender",
  "sky",
  "rose",
] as const;
export type AccentName = (typeof ACCENTS)[number];

export const RADIUS_SCALES = ["sharp", "crisp", "rounded", "pill"] as const;
export type RadiusScale = (typeof RADIUS_SCALES)[number];

export const DENSITY_SCALES = ["compact", "comfortable", "spacious"] as const;
export type DensityScale = (typeof DENSITY_SCALES)[number];

export const FONT_PAIRINGS = [
  "geist",
  "editorial",
  "geometric",
  "technical",
] as const;
export type FontPairing = (typeof FONT_PAIRINGS)[number];

export const SIDEBAR_VARIANTS = ["floating", "inset", "docked"] as const;
export type SidebarVariant = (typeof SIDEBAR_VARIANTS)[number];

export const SIDEBAR_SIDES = ["left", "right"] as const;
export type SidebarSide = (typeof SIDEBAR_SIDES)[number];

export const SIDEBAR_COLLAPSIBLES = ["icon", "offcanvas"] as const;
export type SidebarCollapsible = (typeof SIDEBAR_COLLAPSIBLES)[number];

export const SIDEBAR_WIDTHS = ["compact", "default", "wide"] as const;
export type SidebarWidth = (typeof SIDEBAR_WIDTHS)[number];

export const LOCALES = ["en", "id"] as const;
export type Locale = (typeof LOCALES)[number];

function isMemberOf<const T extends readonly string[]>(
  allowed: T,
  value: unknown,
): value is T[number] {
  return (
    typeof value === "string" && (allowed as readonly string[]).includes(value)
  );
}

export const isThemeMode = (v: unknown): v is ThemeMode =>
  isMemberOf(THEMES, v);
export const isThemePreset = (v: unknown): v is ThemePreset =>
  isMemberOf(THEME_PRESETS, v);
export const isGlassIntensity = (v: unknown): v is GlassIntensity =>
  isMemberOf(GLASS_MODES, v);
export const isAccentName = (v: unknown): v is AccentName =>
  isMemberOf(ACCENTS, v);
export const isRadiusScale = (v: unknown): v is RadiusScale =>
  isMemberOf(RADIUS_SCALES, v);
export const isDensityScale = (v: unknown): v is DensityScale =>
  isMemberOf(DENSITY_SCALES, v);
export const isFontPairing = (v: unknown): v is FontPairing =>
  isMemberOf(FONT_PAIRINGS, v);
export const isSidebarVariant = (v: unknown): v is SidebarVariant =>
  isMemberOf(SIDEBAR_VARIANTS, v);
export const isSidebarSide = (v: unknown): v is SidebarSide =>
  isMemberOf(SIDEBAR_SIDES, v);
export const isSidebarCollapsible = (v: unknown): v is SidebarCollapsible =>
  isMemberOf(SIDEBAR_COLLAPSIBLES, v);
export const isSidebarWidth = (v: unknown): v is SidebarWidth =>
  isMemberOf(SIDEBAR_WIDTHS, v);

export type AccentGroup = "vivid" | "editorial" | "pastel";

export const accentPalettes: Record<
  AccentName,
  {
    group: AccentGroup;
    label: string;
    light: string;
    dark: string;
    softLight: string;
    softDark: string;
  }
> = {
  indigo: {
    group: "vivid",
    label: "Indigo",
    light: "#4f46e5",
    dark: "#6366f1",
    softLight: "rgba(79, 70, 229, 0.12)",
    softDark: "rgba(99, 102, 241, 0.18)",
  },
  blue: {
    group: "vivid",
    label: "Blue",
    light: "#0071e3",
    dark: "#0a84ff",
    softLight: "rgba(0, 113, 227, 0.12)",
    softDark: "rgba(10, 132, 255, 0.18)",
  },
  emerald: {
    group: "vivid",
    label: "Emerald",
    light: "#059669",
    dark: "#10b981",
    softLight: "rgba(5, 150, 105, 0.12)",
    softDark: "rgba(16, 185, 129, 0.18)",
  },
  orange: {
    group: "vivid",
    label: "Orange",
    light: "#ea580c",
    dark: "#f97316",
    softLight: "rgba(234, 88, 12, 0.12)",
    softDark: "rgba(249, 115, 22, 0.18)",
  },
  graphite: {
    group: "vivid",
    label: "Graphite",
    light: "#4b5563",
    dark: "#9ca3af",
    softLight: "rgba(75, 85, 99, 0.12)",
    softDark: "rgba(156, 163, 175, 0.18)",
  },
  coral: {
    group: "editorial",
    label: "Coral",
    light: "#d4563b",
    dark: "#e6735a",
    softLight: "rgba(212, 86, 59, 0.12)",
    softDark: "rgba(230, 115, 90, 0.18)",
  },
  sage: {
    group: "editorial",
    label: "Sage",
    light: "#557052",
    dark: "#7da179",
    softLight: "rgba(85, 112, 82, 0.12)",
    softDark: "rgba(125, 161, 121, 0.18)",
  },
  amber: {
    group: "editorial",
    label: "Amber",
    light: "#ad7a01",
    dark: "#d9a226",
    softLight: "rgba(173, 122, 1, 0.12)",
    softDark: "rgba(217, 162, 38, 0.18)",
  },
  lavender: {
    group: "pastel",
    label: "Lavender",
    light: "#6952b8",
    dark: "#b8a8ff",
    softLight: "rgba(105, 82, 184, 0.12)",
    softDark: "rgba(184, 168, 255, 0.18)",
  },
  sky: {
    group: "pastel",
    label: "Sky",
    light: "#2d6ea3",
    dark: "#8cc4f8",
    softLight: "rgba(45, 110, 163, 0.12)",
    softDark: "rgba(140, 196, 248, 0.18)",
  },
  rose: {
    group: "pastel",
    label: "Rose",
    light: "#a83864",
    dark: "#f29ec0",
    softLight: "rgba(168, 56, 100, 0.12)",
    softDark: "rgba(242, 158, 192, 0.18)",
  },
};
