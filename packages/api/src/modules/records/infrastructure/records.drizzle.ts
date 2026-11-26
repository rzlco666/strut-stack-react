import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsListResponse,
  RecordsQuery,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { records } from "@strut/db/schema";
import { eq, inArray, sql } from "drizzle-orm";
import type { RecordsRepository } from "../domain/records.port";
import {
  buildBaseConditions,
  buildFacetWhere,
  mapSort,
  toRecordDto,
} from "./records.drizzle-helpers";

export class DrizzleRecordsRepository implements RecordsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(query: RecordsQuery): Promise<RecordsListResponse> {
    const base = buildBaseConditions(query);
    const where = buildFacetWhere(base, query);

    const [rows, aggRows, statusRows, priorityRows, categoryRows] =
      await Promise.all([
        this.db
          .select()
          .from(records)
          .where(where)
          .orderBy(...mapSort(query.sort))
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        this.db
          .select({
            total: sql<number>`count(*)::int`,
            totalAmountCents: sql<number>`coalesce(sum(${records.amountCents}), 0)::int`,
            activeCount: sql<number>`count(*) filter (where ${records.status} = 'active')::int`,
          })
          .from(records)
          .where(where),
        this.db
          .select({ key: records.status, count: sql<number>`count(*)::int` })
          .from(records)
          .where(buildFacetWhere(base, query, "status"))
          .groupBy(records.status),
        this.db
          .select({ key: records.priority, count: sql<number>`count(*)::int` })
          .from(records)
          .where(buildFacetWhere(base, query, "priority"))
          .groupBy(records.priority),
        this.db
          .select({ key: records.category, count: sql<number>`count(*)::int` })
          .from(records)
          .where(buildFacetWhere(base, query, "category"))
          .groupBy(records.category),
      ]);

    const agg = aggRows[0];
    const total = agg?.total ?? 0;
    const toMap = (list: { key: string; count: number }[]) =>
      Object.fromEntries(list.map((x) => [x.key, x.count]));

    return {
      items: rows.map(toRecordDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      facets: {
        status: toMap(statusRows),
        priority: toMap(priorityRows),
        category: toMap(categoryRows),
      },
      summary: {
        totalAmountCents: agg?.totalAmountCents ?? 0,
        activeCount: agg?.activeCount ?? 0,
      },
    };
  }

  async create(input: CreateRecordInput): Promise<StrutRecord> {
    const [maxRow] = await this.db
      .select({
        maxSeq: sql<number>`coalesce(max(cast(substring(${records.code} from 5) as integer)), 0)::int`,
      })
      .from(records);
    const code = `STR-${String((maxRow?.maxSeq ?? 0) + 1).padStart(4, "0")}`;
    const [row] = await this.db
      .insert(records)
      .values({ id: `rec_${crypto.randomUUID().slice(0, 8)}`, code, ...input })
      .returning();
    if (!row) throw new Error("Failed to insert record");
    return toRecordDto(row);
  }

  async update(
    id: string,
    input: UpdateRecordInput,
  ): Promise<StrutRecord | null> {
    const [r] = await this.db
      .update(records)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(records.id, id))
      .returning();
    return r ? toRecordDto(r) : null;
  }

  async bulk(input: BulkRecordActionInput): Promise<number> {
    if (input.action === "delete") {
      const deleted = await this.db
        .delete(records)
        .where(inArray(records.id, input.ids))
        .returning({ id: records.id });
      return deleted.length;
    }
    const nextStatus =
      input.action === "archive" ? "archived" : (input.status ?? "active");
    const updated = await this.db
      .update(records)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(inArray(records.id, input.ids))
      .returning({ id: records.id });
    return updated.length;
  }
}
