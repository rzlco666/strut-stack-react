import { createStore } from "zustand/vanilla";
import type { Locale } from "../i18n";

export type ThemeMode = "light" | "dark" | "system";
export type ThemePreset =
  | "strut"
  | "flexoki"
  | "stone"
  | "pastel"
  | "monochrome";
export type AccentName =
  | "indigo"
  | "blue"
  | "emerald"
  | "orange"
  | "graphite"
  | "coral"
  | "sage"
  | "amber"
  | "lavender"
  | "sky"
  | "rose";
export type GlassIntensity = "solid" | "subtle" | "liquid" | "spatial";
export type RadiusScale = "sharp" | "crisp" | "rounded" | "pill";
export type DensityScale = "compact" | "comfortable" | "spacious";
export type FontPairing = "geist" | "editorial" | "geometric" | "technical";
export type SidebarVariant = "floating" | "inset" | "docked";
export type SidebarSide = "left" | "right";
export type SidebarCollapsible = "icon" | "offcanvas";
export type SidebarWidth = "compact" | "default" | "wide";

export const PREFERENCE_KEYS = {
  theme: "strut-theme-v2",
  preset: "strut-preset",
  accent: "strut-accent",
  locale: "strut-locale",
  glass: "strut-glass",
  refraction: "strut-refraction",
  pressStretch: "strut-stretch",
  radius: "strut-radius",
  density: "strut-density",
  font: "strut-font",
  sidebarCollapsed: "strut-sidebar-collapsed",
  sidebarVariant: "strut-sidebar-variant",
  sidebarSide: "strut-sidebar-side",
  sidebarCollapsible: "strut-sidebar-collapsible",
  sidebarWidth: "strut-sidebar-width",
  notchBarEnabled: "strut-notch-bar",
  inspectorOpen: "strut-inspector-open",
} as const;

export const isThemeMode = (v: unknown): v is ThemeMode =>
  v === "light" || v === "dark" || v === "system";
export const isThemePreset = (v: unknown): v is ThemePreset =>
  v === "strut" ||
  v === "flexoki" ||
  v === "stone" ||
  v === "pastel" ||
  v === "monochrome";
export const isAccentName = (v: unknown): v is AccentName =>
  v === "indigo" ||
  v === "blue" ||
  v === "emerald" ||
  v === "orange" ||
  v === "graphite" ||
  v === "coral" ||
  v === "sage" ||
  v === "amber" ||
  v === "lavender" ||
  v === "sky" ||
  v === "rose";
export const isGlassIntensity = (v: unknown): v is GlassIntensity =>
  v === "solid" || v === "subtle" || v === "liquid" || v === "spatial";
export const isRadiusScale = (v: unknown): v is RadiusScale =>
  v === "sharp" || v === "crisp" || v === "rounded" || v === "pill";
export const isDensityScale = (v: unknown): v is DensityScale =>
  v === "compact" || v === "comfortable" || v === "spacious";
export const isFontPairing = (v: unknown): v is FontPairing =>
  v === "geist" || v === "editorial" || v === "geometric" || v === "technical";
export const isSidebarVariant = (v: unknown): v is SidebarVariant =>
  v === "floating" || v === "inset" || v === "docked";
export const isSidebarSide = (v: unknown): v is SidebarSide =>
  v === "left" || v === "right";
export const isSidebarCollapsible = (v: unknown): v is SidebarCollapsible =>
  v === "icon" || v === "offcanvas";
export const isSidebarWidth = (v: unknown): v is SidebarWidth =>
  v === "compact" || v === "default" || v === "wide";

export interface PreferencesStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PreferencesSnapshot {
  theme: ThemeMode;
  preset: ThemePreset;
  accent: AccentName;
  locale: Locale;
  glass: GlassIntensity;
  refraction: boolean;
  pressStretch: boolean;
  radius: RadiusScale;
  density: DensityScale;
  font: FontPairing;
  sidebarCollapsed: boolean;
  sidebarVariant: SidebarVariant;
  sidebarSide: SidebarSide;
  sidebarCollapsible: SidebarCollapsible;
  sidebarWidth: SidebarWidth;
  notchBarEnabled: boolean;
  inspectorOpen: boolean;
}

export interface PreferencesState extends PreferencesSnapshot {
  setTheme(theme: ThemeMode): void;
  setPreset(preset: ThemePreset): void;
  setAccent(accent: AccentName): void;
  setLocale(locale: Locale): void;
  setGlass(glass: GlassIntensity): void;
  setRefraction(refraction: boolean): void;
  setPressStretch(pressStretch: boolean): void;
  setRadius(radius: RadiusScale): void;
  setDensity(density: DensityScale): void;
  setFont(font: FontPairing): void;
  setSidebarCollapsed(collapsed: boolean): void;
  setSidebarVariant(variant: SidebarVariant): void;
  setSidebarSide(side: SidebarSide): void;
  setSidebarCollapsible(collapsible: SidebarCollapsible): void;
  setSidebarWidth(width: SidebarWidth): void;
  setNotchBarEnabled(enabled: boolean): void;
  setInspectorOpen(open: boolean): void;
  resetPreferences(): void;
  applyPreferencesSnapshot(partial: Record<string, unknown>): void;
}

const DEFAULT_SNAPSHOT: PreferencesSnapshot = {
  theme: "dark",
  preset: "strut",
  accent: "indigo",
  locale: "en",
  glass: "liquid",
  refraction: true,
  pressStretch: true,
  radius: "crisp",
  density: "comfortable",
  font: "geist",
  sidebarCollapsed: false,
  sidebarVariant: "floating",
  sidebarSide: "left",
  sidebarCollapsible: "icon",
  sidebarWidth: "default",
  notchBarEnabled: false,
  inspectorOpen: true,
};

export function createPreferencesStore(
  storage?: PreferencesStorageAdapter,
  defaults?: Partial<PreferencesSnapshot>,
) {
  const base: PreferencesSnapshot = { ...DEFAULT_SNAPSHOT, ...defaults };
  const readBool = (key: string, fallback: boolean): boolean => {
    const raw = storage?.getItem(key);
    if (raw === "true") return true;
    if (raw === "false") return false;
    return fallback;
  };
  const readGuarded = <T>(
    key: string,
    guard: (v: unknown) => v is T,
    fallback: T,
  ): T => {
    const raw = storage?.getItem(key);
    return guard(raw) ? raw : fallback;
  };

  return createStore<PreferencesState>((set) => {
    const persist = <K extends keyof PreferencesSnapshot>(
      key: string,
      field: K,
      value: PreferencesSnapshot[K],
    ) => {
      storage?.setItem(key, String(value));
      set({ [field]: value } as Pick<PreferencesState, K>);
    };

    return {
      theme: readGuarded(PREFERENCE_KEYS.theme, isThemeMode, base.theme),
      preset: readGuarded(PREFERENCE_KEYS.preset, isThemePreset, base.preset),
      accent: readGuarded(PREFERENCE_KEYS.accent, isAccentName, base.accent),
      locale: readGuarded(
        PREFERENCE_KEYS.locale,
        (v): v is Locale => v === "en" || v === "id",
        base.locale,
      ),
      glass: readGuarded(PREFERENCE_KEYS.glass, isGlassIntensity, base.glass),
      refraction: readBool(PREFERENCE_KEYS.refraction, base.refraction),
      pressStretch: readBool(PREFERENCE_KEYS.pressStretch, base.pressStretch),
      radius: readGuarded(PREFERENCE_KEYS.radius, isRadiusScale, base.radius),
      density: readGuarded(
        PREFERENCE_KEYS.density,
        isDensityScale,
        base.density,
      ),
      font: readGuarded(PREFERENCE_KEYS.font, isFontPairing, base.font),
      sidebarCollapsed: readBool(
        PREFERENCE_KEYS.sidebarCollapsed,
        base.sidebarCollapsed,
      ),
      sidebarVariant: readGuarded(
        PREFERENCE_KEYS.sidebarVariant,
        isSidebarVariant,
        base.sidebarVariant,
      ),
      sidebarSide: readGuarded(
        PREFERENCE_KEYS.sidebarSide,
        isSidebarSide,
        base.sidebarSide,
      ),
      sidebarCollapsible: readGuarded(
        PREFERENCE_KEYS.sidebarCollapsible,
        isSidebarCollapsible,
        base.sidebarCollapsible,
      ),
      sidebarWidth: readGuarded(
        PREFERENCE_KEYS.sidebarWidth,
        isSidebarWidth,
        base.sidebarWidth,
      ),
      notchBarEnabled: readBool(
        PREFERENCE_KEYS.notchBarEnabled,
        base.notchBarEnabled,
      ),
      inspectorOpen: readBool(
        PREFERENCE_KEYS.inspectorOpen,
        base.inspectorOpen,
      ),
      setTheme: (v) => persist(PREFERENCE_KEYS.theme, "theme", v),
      setPreset: (v) => persist(PREFERENCE_KEYS.preset, "preset", v),
      setAccent: (v) => persist(PREFERENCE_KEYS.accent, "accent", v),
      setLocale: (v) => persist(PREFERENCE_KEYS.locale, "locale", v),
      setGlass: (v) => persist(PREFERENCE_KEYS.glass, "glass", v),
      setRefraction: (v) =>
        persist(PREFERENCE_KEYS.refraction, "refraction", v),
      setPressStretch: (v) =>
        persist(PREFERENCE_KEYS.pressStretch, "pressStretch", v),
      setRadius: (v) => persist(PREFERENCE_KEYS.radius, "radius", v),
      setDensity: (v) => persist(PREFERENCE_KEYS.density, "density", v),
      setFont: (v) => persist(PREFERENCE_KEYS.font, "font", v),
      setSidebarCollapsed: (v) =>
        persist(PREFERENCE_KEYS.sidebarCollapsed, "sidebarCollapsed", v),
      setSidebarVariant: (v) =>
        persist(PREFERENCE_KEYS.sidebarVariant, "sidebarVariant", v),
      setSidebarSide: (v) =>
        persist(PREFERENCE_KEYS.sidebarSide, "sidebarSide", v),
      setSidebarCollapsible: (v) =>
        persist(PREFERENCE_KEYS.sidebarCollapsible, "sidebarCollapsible", v),
      setSidebarWidth: (v) =>
        persist(PREFERENCE_KEYS.sidebarWidth, "sidebarWidth", v),
      setNotchBarEnabled: (v) =>
        persist(PREFERENCE_KEYS.notchBarEnabled, "notchBarEnabled", v),
      setInspectorOpen: (v) =>
        persist(PREFERENCE_KEYS.inspectorOpen, "inspectorOpen", v),
      resetPreferences: () => {
        for (const [field, storageKey] of Object.entries({
          theme: PREFERENCE_KEYS.theme,
          preset: PREFERENCE_KEYS.preset,
          accent: PREFERENCE_KEYS.accent,
          locale: PREFERENCE_KEYS.locale,
          glass: PREFERENCE_KEYS.glass,
          refraction: PREFERENCE_KEYS.refraction,
          pressStretch: PREFERENCE_KEYS.pressStretch,
          radius: PREFERENCE_KEYS.radius,
          density: PREFERENCE_KEYS.density,
          font: PREFERENCE_KEYS.font,
          sidebarCollapsed: PREFERENCE_KEYS.sidebarCollapsed,
          sidebarVariant: PREFERENCE_KEYS.sidebarVariant,
          sidebarSide: PREFERENCE_KEYS.sidebarSide,
          sidebarCollapsible: PREFERENCE_KEYS.sidebarCollapsible,
          sidebarWidth: PREFERENCE_KEYS.sidebarWidth,
          notchBarEnabled: PREFERENCE_KEYS.notchBarEnabled,
          inspectorOpen: PREFERENCE_KEYS.inspectorOpen,
        })) {
          storage?.setItem(
            storageKey,
            String(base[field as keyof PreferencesSnapshot]),
          );
        }
        set(base);
      },
      applyPreferencesSnapshot: (partial) => {
        const next: Partial<PreferencesSnapshot> = {};
        if (isThemeMode(partial.theme)) next.theme = partial.theme;
        if (isThemePreset(partial.preset)) next.preset = partial.preset;
        if (isAccentName(partial.accent)) next.accent = partial.accent;
        if (partial.locale === "en" || partial.locale === "id")
          next.locale = partial.locale;
        if (isGlassIntensity(partial.glass)) next.glass = partial.glass;
        if (typeof partial.refraction === "boolean")
          next.refraction = partial.refraction;
        if (typeof partial.pressStretch === "boolean")
          next.pressStretch = partial.pressStretch;
        if (isRadiusScale(partial.radius)) next.radius = partial.radius;
        if (isDensityScale(partial.density)) next.density = partial.density;
        if (isFontPairing(partial.font)) next.font = partial.font;
        if (isSidebarVariant(partial.sidebarVariant))
          next.sidebarVariant = partial.sidebarVariant;
        if (isSidebarSide(partial.sidebarSide))
          next.sidebarSide = partial.sidebarSide;
        if (isSidebarCollapsible(partial.sidebarCollapsible))
          next.sidebarCollapsible = partial.sidebarCollapsible;
        if (isSidebarWidth(partial.sidebarWidth))
          next.sidebarWidth = partial.sidebarWidth;
        if (typeof partial.notchBarEnabled === "boolean")
          next.notchBarEnabled = partial.notchBarEnabled;
        for (const [k, v] of Object.entries(next)) {
          const storageKey = PREFERENCE_KEYS[k as keyof typeof PREFERENCE_KEYS];
          if (storageKey) storage?.setItem(storageKey, String(v));
        }
        if (Object.keys(next).length > 0) set(next);
      },
    };
  });
}
