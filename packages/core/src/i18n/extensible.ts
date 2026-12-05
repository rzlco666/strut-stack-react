import { type TranslationKey as BaseTranslationKey, en as baseEn } from "./en";
import { id as baseId } from "./id";
import type { Locale } from "./index";

export type AppDictionary = Readonly<Record<string, string>>;

export interface AppDictionaries<TAppDict extends AppDictionary> {
  readonly en: TAppDict;
  readonly id?: Partial<Record<keyof TAppDict & string, string>>;
}

export type ExtendedTranslationKey<TAppDict extends AppDictionary> =
  | BaseTranslationKey
  | (keyof TAppDict & string);

export type TranslationParams = Readonly<Record<string, string | number>>;

export interface ExtendedI18n<TAppDict extends AppDictionary> {
  readonly en: Readonly<typeof baseEn & TAppDict>;
  readonly id: Readonly<Record<string, string>>;
  readonly isTranslationKey: (
    key: string,
  ) => key is ExtendedTranslationKey<TAppDict>;
  readonly createTranslator: (
    locale: Locale,
  ) => (
    key: ExtendedTranslationKey<TAppDict>,
    params?: TranslationParams,
  ) => string;
  readonly t: (
    locale: Locale,
    key: ExtendedTranslationKey<TAppDict>,
    params?: TranslationParams,
  ) => string;
}

function lookup(
  dict: Readonly<Record<string, string | undefined>>,
  key: string,
): string | undefined {
  return Object.hasOwn(dict, key) ? dict[key] : undefined;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  let text = template;
  for (const [k, v] of Object.entries(params)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

/**
 * Merges consumer EN/ID dictionaries on top of Strut's base dictionaries.
 * Lookup fallback order: app[locale] -> base[locale] -> app.en -> base.en -> key.
 */
export function createI18n<const TAppDict extends AppDictionary>(
  appDicts: AppDictionaries<TAppDict>,
): ExtendedI18n<TAppDict> {
  const baseEnMap: Readonly<Record<string, string>> = baseEn;
  const baseIdMap: Readonly<Record<string, string>> = baseId;
  const appEnMap: Readonly<Record<string, string>> = appDicts.en;
  const appIdMap: Readonly<Record<string, string | undefined>> =
    appDicts.id ?? {};

  const mergedEn: Readonly<typeof baseEn & TAppDict> = {
    ...baseEn,
    ...appDicts.en,
  };

  const mergedId: Record<string, string> = {
    ...baseEn,
    ...appDicts.en,
    ...baseId,
  };
  if (appDicts.id) {
    for (const [key, value] of Object.entries(appDicts.id)) {
      if (value !== undefined) {
        mergedId[key] = value;
      }
    }
  }

  function isTranslationKey(
    key: string,
  ): key is ExtendedTranslationKey<TAppDict> {
    return Object.hasOwn(appEnMap, key) || Object.hasOwn(baseEnMap, key);
  }

  function resolve(locale: Locale, key: string): string {
    if (locale === "id") {
      return (
        lookup(appIdMap, key) ??
        lookup(baseIdMap, key) ??
        lookup(appEnMap, key) ??
        lookup(baseEnMap, key) ??
        key
      );
    }
    return lookup(appEnMap, key) ?? lookup(baseEnMap, key) ?? key;
  }

  function t(
    locale: Locale,
    key: ExtendedTranslationKey<TAppDict>,
    params?: TranslationParams,
  ): string {
    return interpolate(resolve(locale, key), params);
  }

  function createTranslator(locale: Locale) {
    return (
      key: ExtendedTranslationKey<TAppDict>,
      params?: TranslationParams,
    ): string => t(locale, key, params);
  }

  return {
    en: mergedEn,
    id: mergedId,
    isTranslationKey,
    createTranslator,
    t,
  };
}
