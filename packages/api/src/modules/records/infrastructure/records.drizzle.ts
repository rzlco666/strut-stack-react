import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsQuery,
  UpdateRecordInput,
} from "@strut/core";
import { type StrutDb, withSystemDb, withTenantDb } from "@strut/db";
import {
  recordComments,
  records,
  savedViews,
  workspaces,
} from "@strut/db/schema";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { RecordsRepository } from "../domain/records.port";
import {
  buildBaseConditions,
  buildFacetWhere,
  mapSort,
  toRecordDto,
} from "./records.drizzle-helpers";

function workspacePrefix(workspaceId: string): string {
  if (workspaceId === "ws_acme") return "ACM";
  if (workspaceId === "ws_nova") return "NOV";
  if (workspaceId === "ws_karya") return "KRY";
  return (
    workspaceId
      .replace(/^ws_/, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase() || "STR"
  );
}

export class DrizzleRecordsRepository implements RecordsRepository {
  constructor(private readonly db: StrutDb) {}

  list(workspaceId: string, query: RecordsQuery) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const scopedQuery = { ...query, workspaceId };
        const base = buildBaseConditions(scopedQuery);
        const where = buildFacetWhere(base, scopedQuery);

        const rows = await tx
          .select()
          .from(records)
          .where(where)
          .orderBy(...mapSort(scopedQuery.sort))
          .limit(scopedQuery.pageSize)
          .offset((scopedQuery.page - 1) * scopedQuery.pageSize);
        const aggRows = await tx
          .select({
            total: sql<number>`count(*)::int`,
            totalAmountCents: sql<number>`coalesce(sum(${records.amountCents}), 0)::int`,
            activeCount: sql<number>`count(*) filter (where ${records.status} = 'active')::int`,
          })
          .from(records)
          .where(where);
        const statusRows = await tx
          .select({
            key: records.status,
            count: sql<number>`count(*)::int`,
          })
          .from(records)
          .where(buildFacetWhere(base, scopedQuery, "status"))
          .groupBy(records.status);
        const priorityRows = await tx
          .select({
            key: records.priority,
            count: sql<number>`count(*)::int`,
          })
          .from(records)
          .where(buildFacetWhere(base, scopedQuery, "priority"))
          .groupBy(records.priority);
        const categoryRows = await tx
          .select({
            key: records.category,
            count: sql<number>`count(*)::int`,
          })
          .from(records)
          .where(buildFacetWhere(base, scopedQuery, "category"))
          .groupBy(records.category);

        const total = aggRows[0]?.total ?? 0;
        const toMap = (arr: { key: string; count: number }[]) =>
          Object.fromEntries(arr.map((r) => [r.key, r.count]));

        return {
          items: rows.map(toRecordDto),
          total,
          page: scopedQuery.page,
          pageSize: scopedQuery.pageSize,
          pageCount: Math.max(1, Math.ceil(total / scopedQuery.pageSize)),
          facets: {
            status: toMap(statusRows),
            priority: toMap(priorityRows),
            category: toMap(categoryRows),
          },
          summary: {
            totalAmountCents: aggRows[0]?.totalAmountCents ?? 0,
            activeCount: aggRows[0]?.activeCount ?? 0,
          },
        };
      }),
    );
  }

  findById(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [r] = await tx
          .select()
          .from(records)
          .where(and(eq(records.workspaceId, workspaceId), eq(records.id, id)));
        return r ? toRecordDto(r) : null;
      }),
    );
  }

  countRecords(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .select({ c: count() })
          .from(records)
          .where(eq(records.workspaceId, workspaceId));
        return row?.c ?? 0;
      }),
    );
  }

  getRecordLimit(workspaceId: string) {
    return dbTry(() =>
      withSystemDb(this.db, async (tx) => {
        const [row] = await tx
          .select({ recordLimit: workspaces.recordLimit })
          .from(workspaces)
          .where(eq(workspaces.id, workspaceId));
        return row?.recordLimit ?? 5000;
      }),
    );
  }

  create(workspaceId: string, input: CreateRecordInput) {
    const id = `rec_${crypto.randomUUID().slice(0, 8)}`;
    const prefix = workspacePrefix(workspaceId);
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [maxRow] = await tx
          .select({
            maxNum: sql<number>`coalesce(max(nullif(regexp_replace(${records.code}, '[^0-9]', '', 'g'), '')::int), 0)`,
          })
          .from(records)
          .where(eq(records.workspaceId, workspaceId));
        const code = `${prefix}-${String((maxRow?.maxNum ?? 0) + 1).padStart(4, "0")}`;
        const [row] = await tx
          .insert(records)
          .values({
            id,
            workspaceId,
            code,
            title: input.title,
            status: input.status,
            priority: input.priority,
            category: input.category,
            amountCents: input.amountCents,
            ownerName: input.ownerName,
            department: input.department ?? "General",
            tags: input.tags ?? [],
            dueDate: input.dueDate ? new Date(input.dueDate) : null,
            notes: input.notes ?? null,
          })
          .returning();
        if (!row) throw new Error("Failed to create record");
        return toRecordDto(row);
      }),
    );
  }

  update(workspaceId: string, id: string, input: UpdateRecordInput) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .update(records)
          .set({
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.priority !== undefined
              ? { priority: input.priority }
              : {}),
            ...(input.amountCents !== undefined
              ? { amountCents: input.amountCents }
              : {}),
            ...(input.ownerName !== undefined
              ? { ownerName: input.ownerName }
              : {}),
            ...(input.department !== undefined
              ? { department: input.department }
              : {}),
            ...(input.tags !== undefined ? { tags: input.tags } : {}),
            dueDate:
              input.dueDate === undefined
                ? undefined
                : input.dueDate
                  ? new Date(input.dueDate)
                  : null,
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(records.workspaceId, workspaceId), eq(records.id, id)))
          .returning();
        return row ? toRecordDto(row) : null;
      }),
    );
  }

  bulk(workspaceId: string, input: BulkRecordActionInput) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        if (input.action === "delete") {
          const rows = await tx
            .delete(records)
            .where(
              and(
                eq(records.workspaceId, workspaceId),
                inArray(records.id, input.ids),
              ),
            )
            .returning({ id: records.id });
          return rows.length;
        }
        const status =
          input.action === "archive" ? "archived" : (input.status ?? "active");
        const rows = await tx
          .update(records)
          .set({ status, updatedAt: new Date() })
          .where(
            and(
              eq(records.workspaceId, workspaceId),
              inArray(records.id, input.ids),
            ),
          )
          .returning({ id: records.id });
        return rows.length;
      }),
    );
  }

  importMany(workspaceId: string, items: CreateRecordInput[]) {
    const prefix = workspacePrefix(workspaceId);
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [maxRow] = await tx
          .select({
            maxNum: sql<number>`coalesce(max(nullif(regexp_replace(${records.code}, '[^0-9]', '', 'g'), '')::int), 0)`,
          })
          .from(records)
          .where(eq(records.workspaceId, workspaceId));
        let nextNum = (maxRow?.maxNum ?? 0) + 1;
        await tx.insert(records).values(
          items.map((item) => ({
            id: `rec_${crypto.randomUUID().slice(0, 8)}`,
            workspaceId,
            code: `${prefix}-${String(nextNum++).padStart(4, "0")}`,
            title: item.title,
            status: item.status,
            priority: item.priority,
            category: item.category,
            amountCents: item.amountCents,
            ownerName: item.ownerName,
            department: item.department ?? "General",
            tags: item.tags ?? [],
            dueDate: item.dueDate ? new Date(item.dueDate) : null,
            notes: item.notes ?? null,
          })),
        );
        return items.length;
      }),
    );
  }

  listComments(workspaceId: string, recordId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(recordComments)
          .where(
            and(
              eq(recordComments.workspaceId, workspaceId),
              eq(recordComments.recordId, recordId),
            ),
          )
          .orderBy(recordComments.createdAt)
          .limit(100);
        return rows.map((r) => ({
          id: r.id,
          recordId: r.recordId,
          authorId: r.authorId,
          authorName: r.authorName,
          body: r.body,
          createdAt: r.createdAt.toISOString(),
        }));
      }),
    );
  }

  addComment(
    workspaceId: string,
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .insert(recordComments)
          .values({
            id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
            workspaceId,
            recordId,
            authorId,
            authorName,
            body,
          })
          .returning();
        if (!row) throw new Error("Failed to add comment");
        return {
          id: row.id,
          recordId: row.recordId,
          authorId: row.authorId,
          authorName: row.authorName,
          body: row.body,
          createdAt: row.createdAt.toISOString(),
        };
      }),
    );
  }

  listViews(workspaceId: string, userId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(savedViews)
          .where(
            and(
              eq(savedViews.workspaceId, workspaceId),
              eq(savedViews.userId, userId),
            ),
          )
          .orderBy(desc(savedViews.createdAt))
          .limit(30);
        return rows.map((r) => ({
          id: r.id,
          userId: r.userId,
          name: r.name,
          resource: r.resource,
          filters: r.filters,
          createdAt: r.createdAt.toISOString(),
        }));
      }),
    );
  }

  createView(
    workspaceId: string,
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .insert(savedViews)
          .values({
            id: `view_${crypto.randomUUID().slice(0, 8)}`,
            workspaceId,
            userId,
            name,
            resource: "records",
            filters,
          })
          .returning();
        if (!row) throw new Error("Failed to create view");
        return {
          id: row.id,
          userId: row.userId,
          name: row.name,
          resource: row.resource,
          filters: row.filters,
          createdAt: row.createdAt.toISOString(),
        };
      }),
    );
  }

  deleteView(workspaceId: string, userId: string, viewId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .delete(savedViews)
          .where(
            and(
              eq(savedViews.workspaceId, workspaceId),
              eq(savedViews.id, viewId),
              eq(savedViews.userId, userId),
            ),
          )
          .returning({ id: savedViews.id });
        return rows.length > 0;
      }),
    );
  }
}
