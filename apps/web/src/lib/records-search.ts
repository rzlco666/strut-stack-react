import type { RecordsQuery } from "@strut/core";
import type { SortingState } from "@tanstack/react-table";

const STATUSES = new Set(["draft", "active", "archived"]);
const PRIORITIES = new Set(["low", "medium", "high", "critical"]);
const CATEGORIES = new Set([
  "operations",
  "engineering",
  "finance",
  "security",
]);
const PAGE_SIZES = new Set([10, 15, 25, 50]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SORTS = new Set([
  "code.asc",
  "code.desc",
  "title.asc",
  "title.desc",
  "status.asc",
  "status.desc",
  "priority.asc",
  "priority.desc",
  "category.asc",
  "category.desc",
  "amountCents.asc",
  "amountCents.desc",
  "createdAt.asc",
  "createdAt.desc",
]);

function parseEnumList<T extends string>(
  raw: unknown,
  allowed: Set<string>,
): T[] | undefined {
  if (!raw) return undefined;
  const arr = Array.isArray(raw) ? raw.map(String) : String(raw).split(",");
  const filtered = arr.map((s) => s.trim()).filter((s) => allowed.has(s));
  return filtered.length > 0 ? (filtered as T[]) : undefined;
}

export function parseRecordsSearch(
  raw: Record<string, unknown>,
): Partial<RecordsQuery> {
  const pageNum = Number(raw.page);
  const page = Number.isInteger(pageNum) && pageNum >= 1 ? pageNum : 1;
  const psNum = Number(raw.pageSize);
  const pageSize = (PAGE_SIZES.has(psNum) ? psNum : 15) as 10 | 15 | 25 | 50;
  const search =
    typeof raw.search === "string" && raw.search.trim()
      ? raw.search.trim().slice(0, 120)
      : undefined;
  const rawSort = Array.isArray(raw.sort)
    ? raw.sort.join(",")
    : typeof raw.sort === "string"
      ? raw.sort
      : "";
  const validSort = rawSort
    .split(",")
    .map((s) => s.trim())
    .filter((s) => SORTS.has(s));
  const sort = validSort.length > 0 ? validSort : ["createdAt.desc"];
  const dateFrom =
    typeof raw.dateFrom === "string" && DATE_RE.test(raw.dateFrom)
      ? raw.dateFrom
      : undefined;
  const dateTo =
    typeof raw.dateTo === "string" && DATE_RE.test(raw.dateTo)
      ? raw.dateTo
      : undefined;

  return {
    page,
    pageSize,
    search,
    sort,
    status: parseEnumList(raw.status, STATUSES),
    priority: parseEnumList(raw.priority, PRIORITIES),
    category: parseEnumList(raw.category, CATEGORIES),
    dateFrom,
    dateTo,
  };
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
