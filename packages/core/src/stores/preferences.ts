import { createStore } from "zustand/vanilla";
import type { Locale } from "../i18n";

export type ThemeMode = "light" | "dark" | "system";
export type AccentName = "blue" | "graphite" | "indigo" | "emerald" | "orange";
export type GlassIntensity = "subtle" | "liquid" | "spatial";

export const PREFERENCE_KEYS = {
  theme: "strut-theme-v2",
  accent: "strut-accent",
  locale: "strut-locale",
  glass: "strut-glass",
  workspace: "strut-workspace",
  sidebarCollapsed: "strut-sidebar-collapsed",
  inspectorOpen: "strut-inspector-open",
} as const;

export interface PreferencesStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PreferencesState {
  theme: ThemeMode;
  accent: AccentName;
  locale: Locale;
  glass: GlassIntensity;
  activeWorkspaceId: string;
  sidebarCollapsed: boolean;
  inspectorOpen: boolean;
  setTheme(theme: ThemeMode): void;
  setAccent(accent: AccentName): void;
  setLocale(locale: Locale): void;
  setGlass(glass: GlassIntensity): void;
  setActiveWorkspaceId(workspaceId: string): void;
  setSidebarCollapsed(collapsed: boolean): void;
  setInspectorOpen(open: boolean): void;
}

export function createPreferencesStore(
  storage?: PreferencesStorageAdapter,
  defaults?: {
    theme?: ThemeMode;
    accent?: AccentName;
    locale?: Locale;
    glass?: GlassIntensity;
  },
) {
  const readTheme = (): ThemeMode => {
    const raw = storage?.getItem(PREFERENCE_KEYS.theme);
    return raw === "light" || raw === "dark" || raw === "system"
      ? raw
      : (defaults?.theme ?? "dark");
  };
  const readAccent = (): AccentName => {
    const raw = storage?.getItem(PREFERENCE_KEYS.accent);
    return raw === "blue" ||
      raw === "graphite" ||
      raw === "indigo" ||
      raw === "emerald" ||
      raw === "orange"
      ? raw
      : (defaults?.accent ?? "blue");
  };
  const readLocale = (): Locale => {
    const raw = storage?.getItem(PREFERENCE_KEYS.locale);
    return raw === "en" || raw === "id" ? raw : (defaults?.locale ?? "en");
  };
  const readGlass = (): GlassIntensity => {
    const raw = storage?.getItem(PREFERENCE_KEYS.glass);
    return raw === "subtle" || raw === "liquid" || raw === "spatial"
      ? raw
      : (defaults?.glass ?? "liquid");
  };

  return createStore<PreferencesState>((set) => ({
    theme: readTheme(),
    accent: readAccent(),
    locale: readLocale(),
    glass: readGlass(),
    activeWorkspaceId: storage?.getItem(PREFERENCE_KEYS.workspace) ?? "all",
    sidebarCollapsed:
      storage?.getItem(PREFERENCE_KEYS.sidebarCollapsed) === "true",
    inspectorOpen: storage?.getItem(PREFERENCE_KEYS.inspectorOpen) !== "false",
    setTheme: (theme) => {
      storage?.setItem(PREFERENCE_KEYS.theme, theme);
      set({ theme });
    },
    setAccent: (accent) => {
      storage?.setItem(PREFERENCE_KEYS.accent, accent);
      set({ accent });
    },
    setLocale: (locale) => {
      storage?.setItem(PREFERENCE_KEYS.locale, locale);
      set({ locale });
    },
    setGlass: (glass) => {
      storage?.setItem(PREFERENCE_KEYS.glass, glass);
      set({ glass });
    },
    setActiveWorkspaceId: (activeWorkspaceId) => {
      storage?.setItem(PREFERENCE_KEYS.workspace, activeWorkspaceId);
      set({ activeWorkspaceId });
    },
    setSidebarCollapsed: (sidebarCollapsed) => {
      storage?.setItem(
        PREFERENCE_KEYS.sidebarCollapsed,
        String(sidebarCollapsed),
      );
      set({ sidebarCollapsed });
    },
    setInspectorOpen: (inspectorOpen) => {
      storage?.setItem(PREFERENCE_KEYS.inspectorOpen, String(inspectorOpen));
      set({ inspectorOpen });
    },
  }));
}
