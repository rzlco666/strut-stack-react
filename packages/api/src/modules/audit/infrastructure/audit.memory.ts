import {
  type AuditLogEntry,
  type AuditQuery,
  ok,
  type Result,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class MemoryAuditRepository implements AuditRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(
    query: AuditQuery,
  ): Promise<Result<{ items: AuditLogEntry[]; total: number }, DbError>> {
    const q = query.search?.toLowerCase();
    const filtered = this.store.auditLogs.filter((entry) => {
      if (query.resource && entry.resource !== query.resource) return false;
      if (query.action && entry.action !== query.action) return false;
      if (query.severity && entry.severity !== query.severity) return false;
      if (query.actorId && entry.actorId !== query.actorId) return false;
      if (q) {
        const hay =
          `${entry.actorEmail ?? ""} ${entry.action} ${entry.resource}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const ts = Date.parse(entry.createdAt);
      if (query.dateFrom && ts < Date.parse(`${query.dateFrom}T00:00:00.000Z`))
        return false;
      if (query.dateTo && ts > Date.parse(`${query.dateTo}T23:59:59.999Z`))
        return false;
      return true;
    });
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const start = (query.page - 1) * query.pageSize;
    return ok({
      items: sorted.slice(start, start + query.pageSize),
      total: sorted.length,
    });
  }

  async append(entry: AuditAppendInput): Promise<Result<void, DbError>> {
    this.store.auditLogs.unshift({
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      ...entry,
      severity: entry.severity ?? "info",
      createdAt: new Date().toISOString(),
    });
    return ok(undefined);
  }
}
