export const STORAGE_KEYS = {
  theme: "strut-theme-v2",
  accent: "strut-accent",
  locale: "strut-locale",
  glass: "strut-glass",
} as const;

export const THEMES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEMES)[number];

export const GLASS_MODES = ["subtle", "liquid", "spatial"] as const;
export type GlassIntensity = (typeof GLASS_MODES)[number];

export const ACCENTS = [
  "blue",
  "graphite",
  "indigo",
  "emerald",
  "orange",
] as const;
export type AccentName = (typeof ACCENTS)[number];

export const LOCALES = ["en", "id"] as const;
export type Locale = (typeof LOCALES)[number];

export const accentPalettes: Record<
  AccentName,
  { light: string; dark: string; softLight: string; softDark: string }
> = {
  blue: {
    light: "#0071e3",
    dark: "#0a84ff",
    softLight: "rgba(0, 113, 227, 0.12)",
    softDark: "rgba(10, 132, 255, 0.18)",
  },
  graphite: {
    light: "#4b5563",
    dark: "#9ca3af",
    softLight: "rgba(75, 85, 99, 0.12)",
    softDark: "rgba(156, 163, 175, 0.18)",
  },
  indigo: {
    light: "#4f46e5",
    dark: "#6366f1",
    softLight: "rgba(79, 70, 229, 0.12)",
    softDark: "rgba(99, 102, 241, 0.18)",
  },
  emerald: {
    light: "#059669",
    dark: "#10b981",
    softLight: "rgba(5, 150, 105, 0.12)",
    softDark: "rgba(16, 185, 129, 0.18)",
  },
  orange: {
    light: "#ea580c",
    dark: "#f97316",
    softLight: "rgba(234, 88, 12, 0.12)",
    softDark: "rgba(249, 115, 22, 0.18)",
  },
};
