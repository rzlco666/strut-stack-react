import type { RecordsQuery, StrutRecord } from "@strut/core";
import { records } from "@strut/db/schema";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { escapeLike } from "../../../lib/sql-helpers";

export function buildBaseConditions(q: RecordsQuery): SQL[] {
  const conds: SQL[] = [];
  if (q.workspaceId && q.workspaceId !== "all") {
    conds.push(eq(records.workspaceId, q.workspaceId));
  }
  if (q.search) {
    const p = `%${escapeLike(q.search)}%`;
    const searchCond = or(
      ilike(records.code, p),
      ilike(records.title, p),
      ilike(records.ownerName, p),
    );
    if (searchCond) conds.push(searchCond);
  }
  if (q.dateFrom) {
    conds.push(gte(records.createdAt, new Date(`${q.dateFrom}T00:00:00.000Z`)));
  }
  if (q.dateTo) {
    conds.push(lte(records.createdAt, new Date(`${q.dateTo}T23:59:59.999Z`)));
  }
  return conds;
}

export function buildFacetWhere(
  base: SQL[],
  q: RecordsQuery,
  omit?: "status" | "priority" | "category",
): SQL | undefined {
  const conds = [...base];
  if (omit !== "status" && q.status)
    conds.push(inArray(records.status, q.status));
  if (omit !== "priority" && q.priority) {
    conds.push(inArray(records.priority, q.priority));
  }
  if (omit !== "category" && q.category) {
    conds.push(inArray(records.category, q.category));
  }
  return conds.length > 0 ? and(...conds) : undefined;
}

export function mapSort(sortSpecs: string[]) {
  return sortSpecs.map((spec) => {
    const [field = "createdAt", dir = "desc"] = spec.split(".");
    const fn = dir === "asc" ? asc : desc;
    switch (field) {
      case "code":
        return fn(records.code);
      case "title":
        return fn(records.title);
      case "status":
        return fn(records.status);
      case "priority":
        return fn(records.priority);
      case "category":
        return fn(records.category);
      case "amountCents":
        return fn(records.amountCents);
      default:
        return fn(records.createdAt);
    }
  });
}

export function toRecordDto(r: typeof records.$inferSelect): StrutRecord {
  return {
    ...r,
    status: r.status as StrutRecord["status"],
    priority: r.priority as StrutRecord["priority"],
    category: r.category as StrutRecord["category"],
    tags: r.tags ?? [],
    dueDate: r.dueDate ? r.dueDate.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}
