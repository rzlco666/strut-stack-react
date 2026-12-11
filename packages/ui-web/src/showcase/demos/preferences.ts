import type { AccentName, GlassIntensity, ThemeMode } from "@strut/tokens";

/** Theme/locale state the reference design-system workbench needs from the host app. */
export interface ShowcaseDemoPreferences {
  theme: ThemeMode;
  setThemeWithOrigin: (
    mode: ThemeMode,
    origin?: { x: number; y: number },
  ) => void;
  accent: AccentName;
  setAccent: (accent: AccentName) => void;
  glass: GlassIntensity;
  setGlass: (glass: GlassIntensity) => void;
  locale: "en" | "id";
  setLocale: (locale: "en" | "id") => void;
}
