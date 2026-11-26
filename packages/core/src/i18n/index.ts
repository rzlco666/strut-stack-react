import { en, type TranslationKey } from "./en";
import { id } from "./id";

export type Locale = "en" | "id";
export type { TranslationKey };
export { en, id };

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  id,
};

export function createTranslator(locale: Locale) {
  const dict = dictionaries[locale] ?? en;
  return function t(
    key: TranslationKey,
    params?: Record<string, string | number>,
  ): string {
    let text = dict[key] ?? en[key];
    if (!params) return text;
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
    return text;
  };
}

export function formatCurrencyUSD(amountCents: number, locale: Locale): string {
  const intlLocale = locale === "id" ? "id-ID" : "en-US";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}

export function formatDate(iso: string | Date, locale: Locale): string {
  const intlLocale = locale === "id" ? "id-ID" : "en-US";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}
