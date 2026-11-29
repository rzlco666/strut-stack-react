import {
  createPreferencesStore,
  createTranslator,
  formatCurrencyUSD,
  formatDate,
} from "@strut/core";
import type { ThemeMode } from "@strut/tokens";
import { createContext, type ReactNode, use, useEffect } from "react";
import { useStore } from "zustand";

const preferencesStore = createPreferencesStore(
  {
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
  },
  { theme: "dark", accent: "indigo" },
);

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
  const glass = useStore(preferencesStore, (s) => s.glass);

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

  useEffect(() => {
    document.documentElement.setAttribute("data-glass", glass);
  }, [glass]);

  return (
    <PreferencesContext value={preferencesStore}>{children}</PreferencesContext>
  );
}

export function usePreferences() {
  const store = use(PreferencesContext);
  return useStore(store);
}

const I18N_HELPERS = {
  en: {
    t: createTranslator("en"),
    formatCurrencyUSD: (amountCents: number) =>
      formatCurrencyUSD(amountCents, "en"),
    formatDate: (iso: string | Date) => formatDate(iso, "en"),
  },
  id: {
    t: createTranslator("id"),
    formatCurrencyUSD: (amountCents: number) =>
      formatCurrencyUSD(amountCents, "id"),
    formatDate: (iso: string | Date) => formatDate(iso, "id"),
  },
} as const;

export function useT() {
  const store = use(PreferencesContext);
  const locale = useStore(store, (s) => s.locale);
  const setLocale = useStore(store, (s) => s.setLocale);
  const helpers = I18N_HELPERS[locale];
  return {
    ...helpers,
    locale,
    setLocale,
  };
}
