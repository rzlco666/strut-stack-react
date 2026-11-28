import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsListResponse,
  RecordsQuery,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { recordComments, records, savedViews } from "@strut/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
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

  async findById(id: string): Promise<StrutRecord | null> {
    const [r] = await this.db
      .select()
      .from(records)
      .where(eq(records.id, id))
      .limit(1);
    return r ? toRecordDto(r) : null;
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
      .values({
        id: `rec_${crypto.randomUUID().slice(0, 8)}`,
        code,
        ...input,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
      })
      .returning();
    if (!row) throw new Error("Failed to insert record");
    return toRecordDto(row);
  }

  async update(
    id: string,
    input: UpdateRecordInput,
  ): Promise<StrutRecord | null> {
    const { dueDate, ...rest } = input;
    const [r] = await this.db
      .update(records)
      .set({
        ...rest,
        ...(dueDate !== undefined
          ? { dueDate: dueDate ? new Date(dueDate) : null }
          : {}),
        updatedAt: new Date(),
      })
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

  async importMany(items: CreateRecordInput[]): Promise<number> {
    for (const item of items) {
      await this.create(item);
    }
    return items.length;
  }

  async listComments(recordId: string) {
    const rows = await this.db
      .select()
      .from(recordComments)
      .where(eq(recordComments.recordId, recordId))
      .orderBy(desc(recordComments.createdAt));
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  }

  async addComment(
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    const [row] = await this.db
      .insert(recordComments)
      .values({
        id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
        recordId,
        authorId,
        authorName,
        body,
      })
      .returning();
    if (!row) throw new Error("Failed to insert comment");
    return { ...row, createdAt: row.createdAt.toISOString() };
  }

  async listViews(userId: string) {
    const rows = await this.db
      .select()
      .from(savedViews)
      .where(eq(savedViews.userId, userId))
      .orderBy(desc(savedViews.createdAt));
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  }

  async createView(
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    const [row] = await this.db
      .insert(savedViews)
      .values({
        id: `view_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        name,
        resource: "records",
        filters,
      })
      .returning();
    if (!row) throw new Error("Failed to insert view");
    return { ...row, createdAt: row.createdAt.toISOString() };
  }

  async deleteView(userId: string, viewId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(savedViews)
      .where(and(eq(savedViews.id, viewId), eq(savedViews.userId, userId)))
      .returning({ id: savedViews.id });
    return deleted.length > 0;
  }
}
