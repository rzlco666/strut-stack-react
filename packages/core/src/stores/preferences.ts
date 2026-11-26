import { createStore } from "zustand/vanilla";
import type { Locale } from "../i18n";

export type ThemeMode = "light" | "dark" | "system";
export type AccentName = "blue" | "graphite" | "indigo" | "emerald" | "orange";

export const PREFERENCE_KEYS = {
  theme: "strut-theme",
  accent: "strut-accent",
  locale: "strut-locale",
} as const;

export interface PreferencesStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PreferencesState {
  theme: ThemeMode;
  accent: AccentName;
  locale: Locale;
  setTheme(theme: ThemeMode): void;
  setAccent(accent: AccentName): void;
  setLocale(locale: Locale): void;
}

export function createPreferencesStore(storage?: PreferencesStorageAdapter) {
  const readTheme = (): ThemeMode => {
    const raw = storage?.getItem(PREFERENCE_KEYS.theme);
    return raw === "light" || raw === "dark" || raw === "system"
      ? raw
      : "system";
  };
  const readAccent = (): AccentName => {
    const raw = storage?.getItem(PREFERENCE_KEYS.accent);
    return raw === "blue" ||
      raw === "graphite" ||
      raw === "indigo" ||
      raw === "emerald" ||
      raw === "orange"
      ? raw
      : "blue";
  };
  const readLocale = (): Locale => {
    const raw = storage?.getItem(PREFERENCE_KEYS.locale);
    return raw === "en" || raw === "id" ? raw : "en";
  };

  return createStore<PreferencesState>((set) => ({
    theme: readTheme(),
    accent: readAccent(),
    locale: readLocale(),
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
  }));
}
