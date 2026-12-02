import {
  createPreferencesStore,
  createTranslator,
  formatCurrencyUSD,
  formatDate,
} from "@strut/core";
import type { ThemeMode } from "@strut/tokens";
import { createContext, type ReactNode, use, useEffect } from "react";
import { useStore } from "zustand";
import { syncDynamicFavicon } from "./favicon";
import { loadFontPairing } from "./font-loader";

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

function applyTheme(mode: ThemeMode, origin?: { x: number; y: number }) {
  const next = resolveTheme(mode);
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === next) return;
  if (origin) {
    const r = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    );
    root.style.setProperty("--vt-x", `${origin.x}px`);
    root.style.setProperty("--vt-y", `${origin.y}px`);
    root.style.setProperty("--vt-r", `${Math.ceil(r)}px`);
  }
  const run = () => root.setAttribute("data-theme", next);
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
  const preset = useStore(preferencesStore, (s) => s.preset);
  const accent = useStore(preferencesStore, (s) => s.accent);
  const locale = useStore(preferencesStore, (s) => s.locale);
  const glass = useStore(preferencesStore, (s) => s.glass);
  const refraction = useStore(preferencesStore, (s) => s.refraction);
  const pressStretch = useStore(preferencesStore, (s) => s.pressStretch);
  const radius = useStore(preferencesStore, (s) => s.radius);
  const density = useStore(preferencesStore, (s) => s.density);
  const font = useStore(preferencesStore, (s) => s.font);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-preset", preset);
  }, [preset]);

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute("data-glass", glass);
  }, [glass]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-refraction",
      refraction ? "on" : "off",
    );
  }, [refraction]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-stretch",
      pressStretch ? "on" : "off",
    );
  }, [pressStretch]);

  useEffect(() => {
    document.documentElement.setAttribute("data-radius", radius);
  }, [radius]);

  useEffect(() => {
    document.documentElement.setAttribute("data-density", density);
  }, [density]);

  useEffect(() => {
    document.documentElement.setAttribute("data-font", font);
    loadFontPairing(font).catch(() => {});
  }, [font]);

  useEffect(() => {
    const id = requestAnimationFrame(() => syncDynamicFavicon());
    return () => cancelAnimationFrame(id);
  });

  return (
    <PreferencesContext value={preferencesStore}>{children}</PreferencesContext>
  );
}

export function usePreferences() {
  const store = use(PreferencesContext);
  const state = useStore(store);
  return {
    ...state,
    setThemeWithOrigin: (
      mode: ThemeMode,
      origin?: { x: number; y: number },
    ) => {
      if (origin) applyTheme(mode, origin);
      state.setTheme(mode);
    },
  };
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
