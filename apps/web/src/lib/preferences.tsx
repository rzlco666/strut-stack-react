import {
  createPreferencesStore,
  createTranslator,
  formatCurrencyUSD,
  formatDate,
  type Locale,
} from "@strut/core";
import type { AccentName, ThemeMode } from "@strut/tokens";
import { createContext, type ReactNode, useContext, useEffect } from "react";
import { useStore } from "zustand";

const preferencesStore = createPreferencesStore({
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore storage errors
    }
  },
});

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode !== "system") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(mode: ThemeMode) {
  const next = resolveTheme(mode);
  if (document.documentElement.getAttribute("data-theme") === next) return;
  const run = () => document.documentElement.setAttribute("data-theme", next);
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready?: Promise<void>;
      finished?: Promise<void>;
    };
  };
  if (doc.startViewTransition) {
    const vt = doc.startViewTransition(run);
    vt?.ready?.catch(() => {});
    vt?.finished?.catch(() => {});
  } else run();
}

const PreferencesContext = createContext(preferencesStore);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const theme = useStore(preferencesStore, (s) => s.theme);
  const accent = useStore(preferencesStore, (s) => s.accent);
  const locale = useStore(preferencesStore, (s) => s.locale);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <PreferencesContext.Provider value={preferencesStore}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): {
  theme: ThemeMode;
  accent: AccentName;
  locale: Locale;
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
  setLocale: (locale: Locale) => void;
} {
  const store = useContext(PreferencesContext);
  return useStore(store);
}

export function useT() {
  const { locale, setLocale } = usePreferences();
  const t = createTranslator(locale);
  return {
    t,
    locale,
    setLocale,
    formatCurrencyUSD: (amountCents: number) =>
      formatCurrencyUSD(amountCents, locale),
    formatDate: (iso: string | Date) => formatDate(iso, locale),
  };
}
