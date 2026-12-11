import { en, type TranslationKey } from "./en";
import { id } from "./id";

export type Locale = "en" | "id";
export {
  type AppDictionaries,
  type AppDictionary,
  createI18n,
  type ExtendedI18n,
  type ExtendedTranslationKey,
  type TranslationParams,
} from "./extensible";
export type { TranslationKey };
export { en, id };

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  id,
};

export function isTranslationKey(key: string): key is TranslationKey {
  return Object.hasOwn(en, key);
}

export function createTranslator(locale: Locale) {
  const dict = dictionaries[locale] ?? en;
  return function t(
    key: TranslationKey,
    params?: Record<string, string | number>,
  ): string {
    let text = dict[key] ?? en[key] ?? key;
    if (!params) return text;
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
    return text;
  };
}

const usdFormatters: Record<Locale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  id: new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
};

const dateFormatters: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }),
  id: new Intl.DateTimeFormat("id-ID", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }),
};

export function formatCurrencyUSD(amountCents: number, locale: Locale): string {
  return usdFormatters[locale].format(amountCents / 100);
}

export function formatDate(iso: string | Date, locale: Locale): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return dateFormatters[locale].format(date);
}
