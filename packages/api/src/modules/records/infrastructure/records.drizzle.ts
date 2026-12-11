import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsQuery,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";
import type { StrutDb, StrutTx } from "@strut/db";
import {
  recordComments,
  records,
  savedViews,
  workspaces,
} from "@strut/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { workspaceRecordPrefix } from "../../../lib/sql-helpers";
import {
  assertRecordQuota,
  runTenantWrite,
  tenantDbRead,
} from "../../../lib/tenant-write";
import type { RecordsRepository } from "../domain/records.port";
import { fetchRecordsListPage } from "./records-list.drizzle";

function recordPk(workspaceId: string, id: string) {
  return and(eq(records.workspaceId, workspaceId), eq(records.id, id));
}

function toRecordDto(r: typeof records.$inferSelect): StrutRecord {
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

function buildRecordUpdateSet(input: UpdateRecordInput) {
  return {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.priority !== undefined ? { priority: input.priority } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.amountCents !== undefined
      ? { amountCents: input.amountCents }
      : {}),
    ...(input.ownerName !== undefined ? { ownerName: input.ownerName } : {}),
    ...(input.department !== undefined ? { department: input.department } : {}),
    ...(input.tags !== undefined ? { tags: input.tags } : {}),
    dueDate:
      input.dueDate === undefined
        ? undefined
        : input.dueDate
          ? new Date(input.dueDate)
          : null,
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    updatedAt: new Date(),
  };
}

async function recordExistsOnTx(tx: StrutTx, workspaceId: string, id: string) {
  const [row] = await tx
    .select({ id: records.id })
    .from(records)
    .where(recordPk(workspaceId, id))
    .limit(1);
  return Boolean(row);
}

export async function findRecordOnTx(
  tx: StrutTx,
  workspaceId: string,
  id: string,
): Promise<StrutRecord | null> {
  const [row] = await tx
    .select()
    .from(records)
    .where(recordPk(workspaceId, id));
  return row ? toRecordDto(row) : null;
}

export async function updateRecordOnTx(
  tx: StrutTx,
  workspaceId: string,
  id: string,
  input: UpdateRecordInput,
) {
  const [row] = await tx
    .update(records)
    .set(buildRecordUpdateSet(input))
    .where(recordPk(workspaceId, id))
    .returning();
  return row ? toRecordDto(row) : null;
}

async function patchRecordOnTx(
  tx: StrutTx,
  workspaceId: string,
  id: string,
  input: UpdateRecordInput,
) {
  const before = await findRecordOnTx(tx, workspaceId, id);
  const after = await updateRecordOnTx(tx, workspaceId, id, input);
  return { before, after };
}

function recordsByIdsWhere(workspaceId: string, ids: string[]) {
  return and(eq(records.workspaceId, workspaceId), inArray(records.id, ids));
}

async function allocateRecordSeqs(
  tx: StrutTx,
  workspaceId: string,
  count: number,
) {
  const [row] = await tx
    .update(workspaces)
    .set({
      recordNextSeq: sql`${workspaces.recordNextSeq} + ${count}`,
      updatedAt: new Date(),
    })
    .where(eq(workspaces.id, workspaceId))
    .returning({ seq: workspaces.recordNextSeq });
  const endSeq = row?.seq ?? count;
  return { start: endSeq - count + 1, end: endSeq };
}

function newRecordRow(
  workspaceId: string,
  id: string,
  code: string,
  input: CreateRecordInput,
) {
  return {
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
  };
}

const commentDto = (r: typeof recordComments.$inferSelect) => ({
  id: r.id,
  recordId: r.recordId,
  authorId: r.authorId,
  authorName: r.authorName,
  body: r.body,
  createdAt: r.createdAt.toISOString(),
});

const savedViewDto = (r: typeof savedViews.$inferSelect) => ({
  id: r.id,
  userId: r.userId,
  name: r.name,
  resource: r.resource,
  filters: r.filters,
  createdAt: r.createdAt.toISOString(),
});

export class DrizzleRecordsRepository implements RecordsRepository {
  constructor(private readonly db: StrutDb) {}

  list(workspaceId: string, query: RecordsQuery) {
    return tenantDbRead(this.db, workspaceId, (tx) =>
      fetchRecordsListPage(tx, workspaceId, query, toRecordDto),
    );
  }

  findById(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, (tx) =>
      findRecordOnTx(tx, workspaceId, id),
    );
  }

  create(workspaceId: string, input: CreateRecordInput) {
    const id = `rec_${crypto.randomUUID().slice(0, 8)}`;
    const prefix = workspaceRecordPrefix(workspaceId);
    return runTenantWrite(this.db, workspaceId, async (tx) => {
      await assertRecordQuota(tx, workspaceId, 1);
      const { end: seq } = await allocateRecordSeqs(tx, workspaceId, 1);
      const code = `${prefix}-${String(seq).padStart(4, "0")}`;
      const [row] = await tx
        .insert(records)
        .values(newRecordRow(workspaceId, id, code, input))
        .returning();
      if (!row) throw new Error("Failed to create record");
      return toRecordDto(row);
    });
  }

  update(workspaceId: string, id: string, input: UpdateRecordInput) {
    return tenantDbRead(this.db, workspaceId, (tx) =>
      patchRecordOnTx(tx, workspaceId, id, input),
    );
  }

  bulk(workspaceId: string, input: BulkRecordActionInput) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      if (input.action === "delete") {
        const rows = await tx
          .delete(records)
          .where(recordsByIdsWhere(workspaceId, input.ids))
          .returning({ id: records.id });
        return rows.length;
      }
      const status = input.action === "archive" ? "archived" : input.status;
      const rows = await tx
        .update(records)
        .set({ status, updatedAt: new Date() })
        .where(recordsByIdsWhere(workspaceId, input.ids))
        .returning({ id: records.id });
      return rows.length;
    });
  }

  importMany(workspaceId: string, items: CreateRecordInput[]) {
    const prefix = workspaceRecordPrefix(workspaceId);
    return runTenantWrite(this.db, workspaceId, async (tx) => {
      await assertRecordQuota(tx, workspaceId, items.length);
      const { start: nextNum } = await allocateRecordSeqs(
        tx,
        workspaceId,
        items.length,
      );
      let seq = nextNum;
      await tx
        .insert(records)
        .values(
          items.map((item) =>
            newRecordRow(
              workspaceId,
              `rec_${crypto.randomUUID().slice(0, 8)}`,
              `${prefix}-${String(seq++).padStart(4, "0")}`,
              item,
            ),
          ),
        );
      return items.length;
    });
  }

  listComments(workspaceId: string, recordId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      if (!(await recordExistsOnTx(tx, workspaceId, recordId))) return null;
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
      return rows.map(commentDto);
    });
  }

  addComment(
    workspaceId: string,
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      if (!(await recordExistsOnTx(tx, workspaceId, recordId))) return null;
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
      return commentDto(row);
    });
  }

  listViews(workspaceId: string, userId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return rows.map(savedViewDto);
    });
  }

  createView(
    workspaceId: string,
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return savedViewDto(row);
    });
  }

  deleteView(workspaceId: string, userId: string, viewId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
    });
  }
}
