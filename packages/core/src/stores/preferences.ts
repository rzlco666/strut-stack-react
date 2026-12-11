import {
  type AccentName,
  type DensityScale,
  type FontPairing,
  type GlassIntensity,
  isAccentName,
  isDensityScale,
  isFontPairing,
  isGlassIntensity,
  isRadiusScale,
  isSidebarCollapsible,
  isSidebarSide,
  isSidebarVariant,
  isSidebarWidth,
  isThemeMode,
  isThemePreset,
  type RadiusScale,
  type SidebarCollapsible,
  type SidebarSide,
  type SidebarVariant,
  type SidebarWidth,
  STORAGE_KEYS,
  type ThemeMode,
  type ThemePreset,
} from "@strut/tokens";
import { createStore } from "zustand/vanilla";
import type { Locale } from "../i18n";

export type {
  AccentName,
  DensityScale,
  FontPairing,
  GlassIntensity,
  RadiusScale,
  SidebarCollapsible,
  SidebarSide,
  SidebarVariant,
  SidebarWidth,
  ThemeMode,
  ThemePreset,
} from "@strut/tokens";

export const PREFERENCE_KEYS = {
  theme: STORAGE_KEYS.theme,
  preset: STORAGE_KEYS.preset,
  accent: STORAGE_KEYS.accent,
  locale: STORAGE_KEYS.locale,
  glass: STORAGE_KEYS.glass,
  refraction: STORAGE_KEYS.refraction,
  pressStretch: STORAGE_KEYS.stretch,
  radius: STORAGE_KEYS.radius,
  density: STORAGE_KEYS.density,
  font: STORAGE_KEYS.font,
  sidebarCollapsed: "strut-sidebar-collapsed",
  sidebarVariant: "strut-sidebar-variant",
  sidebarSide: "strut-sidebar-side",
  sidebarCollapsible: "strut-sidebar-collapsible",
  sidebarWidth: "strut-sidebar-width",
  notchBarEnabled: "strut-notch-bar",
  inspectorOpen: "strut-inspector-open",
} as const;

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

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isLocale = (v: unknown): v is Locale => v === "en" || v === "id";

const FIELD_GUARDS: {
  [K in keyof PreferencesSnapshot]: (v: unknown) => v is PreferencesSnapshot[K];
} = {
  theme: isThemeMode,
  preset: isThemePreset,
  accent: isAccentName,
  locale: isLocale,
  glass: isGlassIntensity,
  refraction: isBool,
  pressStretch: isBool,
  radius: isRadiusScale,
  density: isDensityScale,
  font: isFontPairing,
  sidebarCollapsed: isBool,
  sidebarVariant: isSidebarVariant,
  sidebarSide: isSidebarSide,
  sidebarCollapsible: isSidebarCollapsible,
  sidebarWidth: isSidebarWidth,
  notchBarEnabled: isBool,
  inspectorOpen: isBool,
};

const BOOL_FIELDS = new Set<keyof PreferencesSnapshot>([
  "refraction",
  "pressStretch",
  "sidebarCollapsed",
  "notchBarEnabled",
  "inspectorOpen",
]);

export function createPreferencesStore(
  storage?: PreferencesStorageAdapter,
  defaults?: Partial<PreferencesSnapshot>,
) {
  const base: PreferencesSnapshot = { ...DEFAULT_SNAPSHOT, ...defaults };
  const initial = { ...base };
  for (const key of Object.keys(PREFERENCE_KEYS) as Array<
    keyof PreferencesSnapshot
  >) {
    const raw = storage?.getItem(PREFERENCE_KEYS[key]);
    if (raw === null || raw === undefined) continue;
    if (BOOL_FIELDS.has(key)) {
      if (raw === "true" || raw === "false") {
        (initial as Record<string, unknown>)[key] = raw === "true";
      }
    } else if (FIELD_GUARDS[key](raw)) {
      (initial as Record<string, unknown>)[key] = raw;
    }
  }

  return createStore<PreferencesState>((set) => {
    const p =
      <K extends keyof PreferencesSnapshot>(field: K) =>
      (value: PreferencesSnapshot[K]) => {
        storage?.setItem(PREFERENCE_KEYS[field], String(value));
        set({ [field]: value } as Pick<PreferencesState, K>);
      };

    return {
      ...initial,
      setTheme: p("theme"),
      setPreset: p("preset"),
      setAccent: p("accent"),
      setLocale: p("locale"),
      setGlass: p("glass"),
      setRefraction: p("refraction"),
      setPressStretch: p("pressStretch"),
      setRadius: p("radius"),
      setDensity: p("density"),
      setFont: p("font"),
      setSidebarCollapsed: p("sidebarCollapsed"),
      setSidebarVariant: p("sidebarVariant"),
      setSidebarSide: p("sidebarSide"),
      setSidebarCollapsible: p("sidebarCollapsible"),
      setSidebarWidth: p("sidebarWidth"),
      setNotchBarEnabled: p("notchBarEnabled"),
      setInspectorOpen: p("inspectorOpen"),
      resetPreferences: () => {
        for (const [field, storageKey] of Object.entries(PREFERENCE_KEYS)) {
          storage?.setItem(
            storageKey,
            String(base[field as keyof PreferencesSnapshot]),
          );
        }
        set(base);
      },
      applyPreferencesSnapshot: (partial) => {
        const next: Partial<PreferencesSnapshot> = {};
        for (const [field, guard] of Object.entries(FIELD_GUARDS) as Array<
          [keyof PreferencesSnapshot, (v: unknown) => boolean]
        >) {
          if (field === "sidebarCollapsed" || field === "inspectorOpen")
            continue;
          const val = partial[field];
          if (guard(val)) {
            (next as Record<string, unknown>)[field] = val;
            storage?.setItem(PREFERENCE_KEYS[field], String(val));
          }
        }
        if (Object.keys(next).length > 0) set(next);
      },
    };
  });
}
