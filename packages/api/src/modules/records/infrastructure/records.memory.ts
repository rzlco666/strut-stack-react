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

function matchesBase(r: StrutRecord, q: RecordsQuery): boolean {
  if (
    q.workspaceId &&
    q.workspaceId !== "all" &&
    r.workspaceId !== q.workspaceId
  ) {
    return false;
  }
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

export class MemoryRecordsRepository implements RecordsRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(query: RecordsQuery) {
    const base = this.store.records.filter((r) => matchesBase(r, query));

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
        counts[r[key]] = (counts[r[key]] ?? 0) + 1;
      }
      return counts;
    };

    const filtered = base.filter((r) => {
      if (query.status && !query.status.includes(r.status)) return false;
      if (query.priority && !query.priority.includes(r.priority)) return false;
      if (query.category && !query.category.includes(r.category)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      for (const spec of query.sort) {
        const [field = "createdAt", dir = "desc"] = spec.split(".");
        const cmp = compareField(a, b, field);
        if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });

    const total = filtered.length;
    const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
    const start = (query.page - 1) * query.pageSize;

    return ok({
      items: filtered.slice(start, start + query.pageSize),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount,
      facets: {
        status: countFacet("status", "status"),
        priority: countFacet("priority", "priority"),
        category: countFacet("category", "category"),
      },
      summary: {
        totalAmountCents: filtered.reduce((acc, r) => acc + r.amountCents, 0),
        activeCount: filtered.filter((r) => r.status === "active").length,
      },
    });
  }

  async findById(id: string) {
    return ok(this.store.records.find((r) => r.id === id) ?? null);
  }

  async create(input: CreateRecordInput) {
    this.store.recordSeq += 1;
    const now = new Date().toISOString();
    const rec: StrutRecord = {
      id: `rec_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId: input.workspaceId ?? "ws_core",
      code: `STR-${String(this.store.recordSeq).padStart(4, "0")}`,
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

  async update(id: string, input: UpdateRecordInput) {
    const idx = this.store.records.findIndex((r) => r.id === id);
    if (idx === -1) return ok(null);
    const cur = this.store.records[idx];
    if (!cur) return ok(null);
    const updated: StrutRecord = {
      ...cur,
      workspaceId: input.workspaceId ?? cur.workspaceId,
      title: input.title ?? cur.title,
      status: input.status ?? cur.status,
      priority: input.priority ?? cur.priority,
      category: input.category ?? cur.category,
      amountCents: input.amountCents ?? cur.amountCents,
      ownerName: input.ownerName ?? cur.ownerName,
      department: input.department ?? cur.department,
      tags: input.tags ?? cur.tags,
      dueDate: input.dueDate !== undefined ? input.dueDate : cur.dueDate,
      notes: input.notes !== undefined ? input.notes : cur.notes,
      updatedAt: new Date().toISOString(),
    };
    this.store.records[idx] = updated;
    return ok(updated);
  }

  async bulk(input: BulkRecordActionInput) {
    const idSet = new Set(input.ids);
    if (input.action === "delete") {
      const before = this.store.records.length;
      this.store.records = this.store.records.filter((r) => !idSet.has(r.id));
      return ok(before - this.store.records.length);
    }
    const nextStatus =
      input.action === "archive" ? "archived" : (input.status ?? "active");
    let count = 0;
    const now = new Date().toISOString();
    for (const r of this.store.records) {
      if (idSet.has(r.id)) {
        r.status = nextStatus;
        r.updatedAt = now;
        count += 1;
      }
    }
    return ok(count);
  }

  async importMany(items: CreateRecordInput[]) {
    for (const item of items) {
      await this.create(item);
    }
    return ok(items.length);
  }

  async listComments(recordId: string) {
    return ok(this.store.recordComments.filter((c) => c.recordId === recordId));
  }

  async addComment(
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ) {
    const comment = {
      id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
      recordId,
      authorId,
      authorName,
      body,
      createdAt: new Date().toISOString(),
    };
    this.store.recordComments.push(comment);
    return ok(comment);
  }

  async listViews(userId: string) {
    return ok(this.store.savedViews.filter((v) => v.userId === userId));
  }

  async createView(
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ) {
    const view = {
      id: `view_${crypto.randomUUID().slice(0, 8)}`,
      userId,
      name,
      resource: "records",
      filters,
      createdAt: new Date().toISOString(),
    };
    this.store.savedViews.push(view);
    return ok(view);
  }

  async deleteView(userId: string, viewId: string) {
    const before = this.store.savedViews.length;
    this.store.savedViews = this.store.savedViews.filter(
      (v) => !(v.id === viewId && v.userId === userId),
    );
    return ok(this.store.savedViews.length < before);
  }
}
