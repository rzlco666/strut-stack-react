import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsQuery,
  UpdateRecordInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { recordComments, records, savedViews } from "@strut/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { RecordsRepository } from "../domain/records.port";
import {
  buildBaseConditions,
  buildFacetWhere,
  mapSort,
  toRecordDto,
} from "./records.drizzle-helpers";

export class DrizzleRecordsRepository implements RecordsRepository {
  constructor(private readonly db: StrutDb) {}

  list(query: RecordsQuery) {
    return dbTry(async () => {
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
            .select({
              key: records.priority,
              count: sql<number>`count(*)::int`,
            })
            .from(records)
            .where(buildFacetWhere(base, query, "priority"))
            .groupBy(records.priority),
          this.db
            .select({
              key: records.category,
              count: sql<number>`count(*)::int`,
            })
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
    });
  }

  findById(id: string) {
    return dbTry(async () => {
      const [r] = await this.db
        .select()
        .from(records)
        .where(eq(records.id, id))
        .limit(1);
      return r ? toRecordDto(r) : null;
    });
  }

  create(input: CreateRecordInput) {
    return dbTry(async () => {
      const row = await this.db.transaction(async (tx) => {
        const [maxRow] = await tx
          .select({
            maxSeq: sql<number>`coalesce(max(cast(substring(${records.code} from 5) as integer)), 0)::int`,
          })
          .from(records);
        const code = `STR-${String((maxRow?.maxSeq ?? 0) + 1).padStart(4, "0")}`;
        const [inserted] = await tx
          .insert(records)
          .values({
            id: `rec_${crypto.randomUUID().slice(0, 8)}`,
            code,
            ...input,
            dueDate: input.dueDate ? new Date(input.dueDate) : null,
          })
          .returning();
        return inserted;
      });
      if (!row) throw new Error("Failed to insert record");
      return toRecordDto(row);
    });
  }

  update(id: string, input: UpdateRecordInput) {
    return dbTry(async () => {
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
    });
  }

  bulk(input: BulkRecordActionInput) {
    return dbTry(async () => {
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
    });
  }

  importMany(items: CreateRecordInput[]) {
    return dbTry(async () => {
      if (items.length === 0) return 0;
      await this.db.transaction(async (tx) => {
        const [maxRow] = await tx
          .select({
            maxSeq: sql<number>`coalesce(max(cast(substring(${records.code} from 5) as integer)), 0)::int`,
          })
          .from(records);
        let seq = maxRow?.maxSeq ?? 0;
        await tx.insert(records).values(
          items.map((item) => {
            seq += 1;
            return {
              id: `rec_${crypto.randomUUID().slice(0, 8)}`,
              code: `STR-${String(seq).padStart(4, "0")}`,
              ...item,
              dueDate: item.dueDate ? new Date(item.dueDate) : null,
            };
          }),
        );
      });
      return items.length;
    });
  }

  listComments(recordId: string) {
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(recordComments)
        .where(eq(recordComments.recordId, recordId))
        .orderBy(desc(recordComments.createdAt))
        .limit(100);
      return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
    });
  }

  addComment(
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    return dbTry(async () => {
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
    });
  }

  listViews(userId: string) {
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(savedViews)
        .where(eq(savedViews.userId, userId))
        .orderBy(desc(savedViews.createdAt))
        .limit(100);
      return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
    });
  }

  createView(userId: string, name: string, filters: Record<string, unknown>) {
    return dbTry(async () => {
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
    });
  }

  deleteView(userId: string, viewId: string) {
    return dbTry(async () => {
      const deleted = await this.db
        .delete(savedViews)
        .where(and(eq(savedViews.id, viewId), eq(savedViews.userId, userId)))
        .returning({ id: savedViews.id });
      return deleted.length > 0;
    });
  }
}
