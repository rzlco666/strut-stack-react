import {
  type BulkRecordActionInput,
  type CreateRecordInput,
  ok,
  type RecordsQuery,
  type StrutRecord,
  type UpdateRecordInput,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { RecordsRepository } from "../domain/records.port";

function matchesBase(
  workspaceId: string,
  r: StrutRecord,
  q: RecordsQuery,
): boolean {
  if (r.workspaceId !== workspaceId) return false;
  if (q.search) {
    const s = q.search.toLowerCase();
    const hay = `${r.code} ${r.title} ${r.ownerName}`.toLowerCase();
    if (!hay.includes(s)) return false;
  }
  const ts = Date.parse(r.createdAt);
  if (q.dateFrom && ts < Date.parse(`${q.dateFrom}T00:00:00.000Z`))
    return false;
  if (q.dateTo && ts > Date.parse(`${q.dateTo}T23:59:59.999Z`)) return false;
  return true;
}

function compareField(a: StrutRecord, b: StrutRecord, field: string): number {
  switch (field) {
    case "code":
      return a.code.localeCompare(b.code);
    case "title":
      return a.title.localeCompare(b.title);
    case "status":
      return a.status.localeCompare(b.status);
    case "priority":
      return a.priority.localeCompare(b.priority);
    case "category":
      return a.category.localeCompare(b.category);
    case "amountCents":
      return a.amountCents - b.amountCents;
    default:
      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  }
}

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

export class MemoryRecordsRepository implements RecordsRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string, query: RecordsQuery) {
    const base = this.store.records.filter((r) =>
      matchesBase(workspaceId, r, query),
    );

    const countFacet = (
      omit: "status" | "priority" | "category",
      key: "status" | "priority" | "category",
    ) => {
      const counts: Record<string, number> = {};
      for (const r of base) {
        if (
          omit !== "status" &&
          query.status &&
          !query.status.includes(r.status)
        )
          continue;
        if (
          omit !== "priority" &&
          query.priority &&
          !query.priority.includes(r.priority)
        )
          continue;
        if (
          omit !== "category" &&
          query.category &&
          !query.category.includes(r.category)
        )
          continue;
        const val = r[key];
        counts[val] = (counts[val] ?? 0) + 1;
      }
      return counts;
    };

    const filtered = base.filter((r) => {
      if (query.status && !query.status.includes(r.status)) return false;
      if (query.priority && !query.priority.includes(r.priority)) return false;
      if (query.category && !query.category.includes(r.category)) return false;
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      for (const token of query.sort) {
        const [field, dir] = token.split(".");
        const cmp = compareField(a, b, field ?? "createdAt");
        if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });

    const total = sorted.length;
    const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
    const start = (query.page - 1) * query.pageSize;
    const items = sorted.slice(start, start + query.pageSize);
    const totalAmountCents = filtered.reduce((s, r) => s + r.amountCents, 0);
    const activeCount = filtered.filter((r) => r.status === "active").length;

    return ok({
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount,
      facets: {
        status: countFacet("status", "status"),
        priority: countFacet("priority", "priority"),
        category: countFacet("category", "category"),
      },
      summary: { totalAmountCents, activeCount },
    });
  }

  async findById(workspaceId: string, id: string) {
    return ok(
      this.store.records.find(
        (r) => r.workspaceId === workspaceId && r.id === id,
      ) ?? null,
    );
  }

  async countRecords(workspaceId: string) {
    return ok(
      this.store.records.filter((r) => r.workspaceId === workspaceId).length,
    );
  }

  async getRecordLimit(workspaceId: string) {
    const ws = this.store.workspaces.find((w) => w.id === workspaceId);
    return ok(ws?.recordLimit ?? 5000);
  }

  async create(workspaceId: string, input: CreateRecordInput) {
    const next = (this.store.recordSeqByWs.get(workspaceId) ?? 0) + 1;
    this.store.recordSeqByWs.set(workspaceId, next);
    const prefix = workspacePrefix(workspaceId);
    const now = new Date().toISOString();
    const rec: StrutRecord = {
      id: `rec_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      code: `${prefix}-${String(next).padStart(4, "0")}`,
      title: input.title,
      status: input.status,
      priority: input.priority,
      category: input.category,
      amountCents: input.amountCents,
      ownerName: input.ownerName,
      department: input.department ?? "General",
      tags: input.tags ?? [],
      dueDate: input.dueDate ?? null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.records.unshift(rec);
    return ok(rec);
  }

  async update(workspaceId: string, id: string, input: UpdateRecordInput) {
    const rec = this.store.records.find(
      (r) => r.workspaceId === workspaceId && r.id === id,
    );
    if (!rec) return ok(null);
    Object.assign(rec, input, { updatedAt: new Date().toISOString() });
    return ok(rec);
  }

  async bulk(workspaceId: string, input: BulkRecordActionInput) {
    const idSet = new Set(input.ids);
    let affected = 0;
    if (input.action === "delete") {
      const before = this.store.records.length;
      this.store.records = this.store.records.filter(
        (r) => !(r.workspaceId === workspaceId && idSet.has(r.id)),
      );
      affected = before - this.store.records.length;
    } else {
      const targetStatus =
        input.action === "archive" ? "archived" : (input.status ?? "active");
      const now = new Date().toISOString();
      for (const r of this.store.records) {
        if (r.workspaceId === workspaceId && idSet.has(r.id)) {
          r.status = targetStatus;
          r.updatedAt = now;
          affected++;
        }
      }
    }
    return ok(affected);
  }

  async importMany(workspaceId: string, items: CreateRecordInput[]) {
    for (const item of items) {
      await this.create(workspaceId, item);
    }
    return ok(items.length);
  }

  async listComments(workspaceId: string, recordId: string) {
    return ok(
      this.store.recordComments.filter(
        (c) => c.workspaceId === workspaceId && c.recordId === recordId,
      ),
    );
  }

  async addComment(
    workspaceId: string,
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    const comment = {
      id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      recordId,
      authorId,
      authorName,
      body,
      createdAt: new Date().toISOString(),
    };
    this.store.recordComments.push(comment);
    return ok(comment);
  }

  async listViews(workspaceId: string, userId: string) {
    return ok(
      this.store.savedViews.filter(
        (v) => v.workspaceId === workspaceId && v.userId === userId,
      ),
    );
  }

  async createView(
    workspaceId: string,
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    const view = {
      id: `view_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      userId,
      name,
      resource: "records",
      filters,
      createdAt: new Date().toISOString(),
    };
    this.store.savedViews.push(view);
    return ok(view);
  }

  async deleteView(workspaceId: string, userId: string, viewId: string) {
    const before = this.store.savedViews.length;
    this.store.savedViews = this.store.savedViews.filter(
      (v) =>
        !(
          v.workspaceId === workspaceId &&
          v.id === viewId &&
          v.userId === userId
        ),
    );
    return ok(this.store.savedViews.length < before);
  }
}
