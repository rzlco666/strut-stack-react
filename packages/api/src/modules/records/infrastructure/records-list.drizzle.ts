import type { RecordsQuery, StrutRecord } from "@strut/core";
import type { StrutTx } from "@strut/db";
import { records } from "@strut/db/schema";
import { asc, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import {
  composeWhere,
  createdAtRangeConditions,
  ilikeContains,
  listPageOffset,
  resolveListWindowAgg,
} from "../../../lib/sql-helpers";

function buildBaseConditions(workspaceId: string, q: RecordsQuery) {
  const conds = [eq(records.workspaceId, workspaceId)];
  if (q.search) {
    const searchCond = ilikeContains(
      [records.code, records.title, records.ownerName],
      q.search,
    );
    if (searchCond) conds.push(searchCond);
  }
  conds.push(
    ...createdAtRangeConditions(records.createdAt, q.dateFrom, q.dateTo),
  );
  return conds;
}

function buildFacetWhere(
  base: ReturnType<typeof buildBaseConditions>,
  q: RecordsQuery,
  omit?: "status" | "priority" | "category",
) {
  return composeWhere(
    ...base,
    omit !== "status" && q.status
      ? inArray(records.status, q.status)
      : undefined,
    omit !== "priority" && q.priority
      ? inArray(records.priority, q.priority)
      : undefined,
    omit !== "category" && q.category
      ? inArray(records.category, q.category)
      : undefined,
  );
}

const FACET_COLUMNS = {
  status: records.status,
  priority: records.priority,
  category: records.category,
} as const;

async function loadRecordFacetMaps(
  tx: StrutTx,
  base: ReturnType<typeof buildBaseConditions>,
  q: RecordsQuery,
) {
  const union = sql.join(
    (Object.keys(FACET_COLUMNS) as (keyof typeof FACET_COLUMNS)[]).map(
      (facet) => {
        const col = FACET_COLUMNS[facet];
        const where = buildFacetWhere(base, q, facet);
        const wherePart = where ? sql`WHERE ${where}` : sql``;
        return sql`
        SELECT ${sql.raw(`'${facet}'`)} AS facet, ${col}::text AS key, count(*)::int AS count
        FROM ${records}
        ${wherePart}
        GROUP BY ${col}
      `;
      },
    ),
    sql` UNION ALL `,
  );
  const rows = await tx
    .select({
      facet: sql<string>`facet`,
      key: sql<string>`key`,
      count: sql<number>`count`,
    })
    .from(sql`(${union}) AS facet_union(facet, key, count)`);

  const facets = {
    status: {} as Record<string, number>,
    priority: {} as Record<string, number>,
    category: {} as Record<string, number>,
  };
  for (const row of rows) {
    if (row.facet in facets) {
      facets[row.facet as keyof typeof facets][row.key] = row.count;
    }
  }
  return facets;
}

const RECORD_SORT_COLUMNS = {
  code: records.code,
  title: records.title,
  status: records.status,
  priority: records.priority,
  category: records.category,
  amountCents: records.amountCents,
  createdAt: records.createdAt,
} as const;

function mapSort(sortSpecs: string[]) {
  const order = sortSpecs.map((spec) => {
    const [field = "createdAt", dir = "desc"] = spec.split(".");
    const col =
      field in RECORD_SORT_COLUMNS
        ? RECORD_SORT_COLUMNS[field as keyof typeof RECORD_SORT_COLUMNS]
        : records.createdAt;
    return (dir === "asc" ? asc : desc)(col);
  });
  order.push(desc(records.id));
  return order;
}

export async function fetchRecordsListPage(
  tx: StrutTx,
  workspaceId: string,
  query: RecordsQuery,
  toDto: (row: typeof records.$inferSelect) => StrutRecord,
) {
  const base = buildBaseConditions(workspaceId, query);
  const where = buildFacetWhere(base, query);

  const recordCols = getTableColumns(records);
  const pageRows = await tx
    .select({
      ...recordCols,
      total: sql<number>`count(*) over()::int`,
      totalAmountCents: sql<number>`coalesce(sum(${records.amountCents}) over(), 0)::int`,
      activeCount: sql<number>`count(*) filter (where ${records.status} = 'active') over()::int`,
    })
    .from(records)
    .where(where)
    .orderBy(...mapSort(query.sort))
    .limit(query.pageSize)
    .offset(listPageOffset(query.page, query.pageSize));
  const facets = await loadRecordFacetMaps(tx, base, query);

  const { total, totalAmountCents, activeCount } = await resolveListWindowAgg(
    pageRows,
    (r) => ({
      total: r.total,
      totalAmountCents: r.totalAmountCents,
      activeCount: r.activeCount,
    }),
    async () => {
      const [agg] = await tx
        .select({
          total: sql<number>`count(*)::int`,
          totalAmountCents: sql<number>`coalesce(sum(${records.amountCents}), 0)::int`,
          activeCount: sql<number>`count(*) filter (where ${records.status} = 'active')::int`,
        })
        .from(records)
        .where(where);
      return agg;
    },
    { total: 0, totalAmountCents: 0, activeCount: 0 },
  );

  return {
    items: pageRows.map((row) => {
      const {
        total: _total,
        totalAmountCents: _amount,
        activeCount: _active,
        ...recordRow
      } = row;
      return toDto(recordRow);
    }),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    facets,
    summary: { totalAmountCents, activeCount },
  };
}
