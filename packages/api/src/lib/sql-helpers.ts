import { and, gte, ilike, inArray, lte, or, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

export function listPageOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function likeContainsPattern(term: string): string {
  return `%${escapeLike(term)}%`;
}

export function ilikeContains(
  columns: readonly PgColumn[],
  term: string,
): SQL | undefined {
  if (columns.length === 0) return undefined;
  return or(...columns.map((col) => ilike(col, likeContainsPattern(term))));
}

export function uniqueStrings(values: readonly string[]): string[] {
  return Array.from(new Set(values));
}

export function rowsToMultimap<T, K, V>(
  rows: readonly T[],
  keyOf: (row: T) => K,
  valOf: (row: T) => V,
): Map<K, V[]> {
  const map = new Map<K, V[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const list = map.get(key);
    if (list) list.push(valOf(row));
    else map.set(key, [valOf(row)]);
  }
  return map;
}

export function optionalInArray(
  column: PgColumn,
  values: string[] | undefined,
): SQL | undefined {
  if (values && values.length > 0) {
    return inArray(column, values);
  }
  return undefined;
}

export function createdAtRangeConditions(
  column: PgColumn,
  dateFrom?: string,
  dateTo?: string,
): SQL[] {
  const conds: SQL[] = [];
  if (dateFrom) {
    conds.push(gte(column, new Date(`${dateFrom}T00:00:00.000Z`)));
  }
  if (dateTo) {
    conds.push(lte(column, new Date(`${dateTo}T23:59:59.999Z`)));
  }
  return conds;
}

export function composeWhere(...parts: (SQL | undefined)[]): SQL | undefined {
  const xs = parts.filter((p): p is SQL => p !== undefined);
  if (xs.length === 0) return undefined;
  if (xs.length === 1) return xs[0];
  return and(...xs);
}

export async function resolveListWindowAgg<T, A extends Record<string, number>>(
  pageRows: T[],
  fromRow: (row: T) => A,
  fallback: () => Promise<A | undefined>,
  zero: A,
): Promise<A> {
  if (pageRows.length > 0) return fromRow(pageRows[0] as T);
  return (await fallback()) ?? zero;
}

export async function mapPaginatedWindowRows<
  TRow extends { total: number },
  TItem,
>(
  pageRows: TRow[],
  countFallback: () => Promise<number | undefined>,
  mapRow: (row: Omit<TRow, "total">) => TItem,
): Promise<{ items: TItem[]; total: number }> {
  const { total } = await resolveListWindowAgg(
    pageRows,
    (r) => ({ total: r.total }),
    async () => {
      const n = await countFallback();
      return n === undefined ? undefined : { total: n };
    },
    { total: 0 },
  );
  const items = pageRows.map((row) => {
    const { total: _windowTotal, ...rest } = row;
    return mapRow(rest);
  });
  return { items, total };
}

export function workspaceRecordPrefix(workspaceId: string): string {
  if (workspaceId === "ws_karya") return "KRY";
  return (
    workspaceId
      .replace(/^ws_/, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase() || "STR"
  );
}
