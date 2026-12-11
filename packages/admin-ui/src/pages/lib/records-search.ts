import { type RecordsQuery, RecordsQuerySchema } from "@strut/core";
import type { SortingState } from "@tanstack/react-table";

/** TanStack search stays partial; the API applies defaults via RecordsQuerySchema. */
export function parseRecordsSearch(
  raw: Record<string, unknown>,
): Partial<RecordsQuery> {
  const p = RecordsQuerySchema.parse(raw);
  const out: Partial<RecordsQuery> = {};
  if (p.page !== 1) out.page = p.page;
  if (p.pageSize !== 15) out.pageSize = p.pageSize;
  if (p.sort.join(",") !== "createdAt.desc") out.sort = p.sort;
  if (p.search) out.search = p.search;
  if (p.status) out.status = p.status;
  if (p.priority) out.priority = p.priority;
  if (p.category) out.category = p.category;
  if (p.dateFrom) out.dateFrom = p.dateFrom;
  if (p.dateTo) out.dateTo = p.dateTo;
  return out;
}

export function apiToSorting(sort: string[]): SortingState {
  return sort.map((s) => {
    const [id, dir] = s.split(".");
    return { id: id ?? "createdAt", desc: dir === "desc" };
  });
}

export function sortingToApi(sorting: SortingState): string[] {
  if (sorting.length === 0) return ["createdAt.desc"];
  return sorting.map((s) => `${s.id}.${s.desc ? "desc" : "asc"}`);
}
