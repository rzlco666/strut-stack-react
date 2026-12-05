import type { SQL } from "drizzle-orm";

/**
 * Minimal Drizzle-compatible PostgreSQL executor.
 * Works with any `StrutDb`, `StrutTx`, or custom test executor without compile-time schema coupling.
 */
export interface SqlExecutor {
  execute(
    query: SQL,
  ): Promise<{ rows: ReadonlyArray<Record<string, unknown>> }>;
}

export function readString(
  row: Record<string, unknown>,
  key: string,
): string | null {
  const val = row[key];
  return typeof val === "string" ? val : null;
}

export function readNumber(
  row: Record<string, unknown>,
  key: string,
): number | null {
  const val = row[key];
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.length > 0) {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function readDateIso(
  row: Record<string, unknown>,
  key: string,
): string | null {
  const val = row[key];
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") return val;
  return null;
}

export function readDateMs(
  row: Record<string, unknown>,
  key: string,
): number | null {
  const val = row[key];
  if (val instanceof Date) return val.getTime();
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

export function readRecord(
  row: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const val = row[key];
  if (typeof val === "object" && val !== null && !Array.isArray(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = v;
    }
    return out;
  }
  return {};
}
