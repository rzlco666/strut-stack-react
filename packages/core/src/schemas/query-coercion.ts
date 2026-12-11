import { z } from "zod";

export const scopedIdSchema = z.string().trim().min(1);

const atLeastOneFieldMessage = "At least one field must be provided";

function refineAtLeastOneKey<T extends Record<string, unknown>>(value: T) {
  return Object.keys(value).length > 0;
}

/** PATCH on optional-only bodies (e.g. settings). */
export function withAtLeastOneField<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape).refine(refineAtLeastOneKey, {
    message: atLeastOneFieldMessage,
  });
}

/** PATCH bodies must change at least one field (avoids noop writes + spurious audit). */
export function partialWithAtLeastOneField<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
) {
  return schema.partial().refine(refineAtLeastOneKey, {
    message: atLeastOneFieldMessage,
  });
}

export function sortQuery(
  allowlist: ReadonlySet<string>,
  fallback: readonly string[] = ["createdAt.desc"],
) {
  const parse = (raw: string | undefined): string[] => {
    if (!raw) return [...fallback];
    const valid = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => allowlist.has(s));
    return valid.length > 0 ? valid : [...fallback];
  };
  return z
    .union([z.string(), z.array(z.string())])
    .optional()
    .superRefine((v, ctx) => {
      if (v === undefined) return;
      const raw = (Array.isArray(v) ? v.join(",") : v).trim();
      if (!raw) return;
      const valid = raw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => allowlist.has(s));
      if (valid.length === 0) {
        ctx.addIssue({ code: "custom", message: "Invalid sort field" });
      }
    })
    .transform((v) => parse(Array.isArray(v) ? v.join(",") : v));
}

export function csvEnumQuery<T extends readonly string[]>(allowed: T) {
  const allowedSet = new Set<string>(allowed);
  return z
    .union([z.string(), z.array(z.string())])
    .optional()
    .superRefine((val, ctx) => {
      if (val === undefined) return;
      const parts = (Array.isArray(val) ? val : val.split(","))
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (parts.length === 0) return;
      if (parts.every((s) => !allowedSet.has(s))) {
        ctx.addIssue({ code: "custom", message: "Invalid enum filter value" });
      }
    })
    .transform((val) => {
      if (!val) return undefined;
      const parts = (Array.isArray(val) ? val : val.split(","))
        .map((s) => s.trim())
        .filter((s) => allowedSet.has(s));
      return parts.length > 0 ? (parts as T[number][]) : undefined;
    });
}

/** Optional search string; whitespace-only and >120 chars fail parse. */
export const optionalSearchQuery = z.string().trim().min(1).max(120).optional();

/** Optional trimmed filter; whitespace-only values fail parse. */
export const optionalTrimmedQuery = z.string().trim().min(1).optional();

function isUtcDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const time = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isNaN(time)) {
    return false;
  }
  return new Date(time).toISOString().slice(0, 10) === value;
}

/** `YYYY-MM-DD` UTC calendar date; invalid values fail parse. */
export const optionalIsoDateQuery = z
  .string()
  .refine(isUtcDateOnly, "Invalid date")
  .optional();

type IsoDateRangeFields = {
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
};

/** Rejects inverted UTC calendar ranges on list query schemas. */
export function refineIsoDateRange(
  data: IsoDateRangeFields,
  ctx: z.RefinementCtx,
): void {
  if (data.dateFrom && data.dateTo && data.dateFrom > data.dateTo) {
    ctx.addIssue({
      code: "custom",
      message: "dateFrom must be on or before dateTo",
      path: ["dateTo"],
    });
  }
}

export const listPageQuery = z.coerce.number().int().min(1).default(1);

const RECORD_PAGE_SIZES = new Set([10, 15, 25, 50]);

export const recordsPageSizeQuery = z.coerce
  .number()
  .int()
  .refine((n) => RECORD_PAGE_SIZES.has(n))
  .default(15);

export function listPageSizeQuery(defaultSize: number, max: number) {
  return z.coerce.number().int().min(1).max(max).default(defaultSize);
}

const QUERY_BOOL_TOKENS = new Set(["true", "1", "false", "0", ""]);

/** Query-string booleans (`true`, `1`, `false`, `0`, empty); unknown strings fail parse. */
export const optionalQueryBoolean = z
  .union([z.boolean(), z.string()])
  .optional()
  .superRefine((value, ctx) => {
    if (value === undefined || typeof value === "boolean") return;
    const normalized = value.trim().toLowerCase();
    if (!QUERY_BOOL_TOKENS.has(normalized)) {
      ctx.addIssue({ code: "custom", message: "Invalid boolean query value" });
    }
  })
  .transform((value) => {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value;
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    return false;
  });
