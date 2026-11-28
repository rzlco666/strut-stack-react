import type { AuditLogEntry, AuditQuery } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class MemoryAuditRepository implements AuditRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(
    query: AuditQuery,
  ): Promise<{ items: AuditLogEntry[]; total: number }> {
    const q = query.search?.toLowerCase();
    const fromMs = query.dateFrom
      ? Date.parse(`${query.dateFrom}T00:00:00.000Z`)
      : null;
    const toMs = query.dateTo
      ? Date.parse(`${query.dateTo}T23:59:59.999Z`)
      : null;

    const filtered = this.store.auditLogs
      .filter((item) => {
        if (query.resource && item.resource !== query.resource) return false;
        if (query.action && item.action !== query.action) return false;
        if (query.severity && item.severity !== query.severity) return false;
        if (query.actorId && item.actorId !== query.actorId) return false;
        const ts = Date.parse(item.createdAt);
        if (fromMs !== null && ts < fromMs) return false;
        if (toMs !== null && ts > toMs) return false;
        if (q) {
          const hay =
            `${item.actorEmail ?? ""} ${item.action} ${item.resource} ${item.targetId ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
    };
  }

  async append(entry: AuditAppendInput): Promise<void> {
    this.store.auditLogs.push({
      ...entry,
      severity: entry.severity ?? "info",
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    });
  }
}
