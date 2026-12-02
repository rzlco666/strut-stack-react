import { type AuditLogEntry, type AuditQuery, ok } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class MemoryAuditRepository implements AuditRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string, query: AuditQuery) {
    const filtered = this.store.auditLogs.filter((a) => {
      if (a.workspaceId !== workspaceId) return false;
      if (query.resource && a.resource !== query.resource) return false;
      if (query.severity && a.severity !== query.severity) return false;
      if (query.search) {
        const q = query.search.toLowerCase();
        const hay =
          `${a.action} ${a.resource} ${a.actorEmail ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const total = sorted.length;
    const start = (query.page - 1) * query.pageSize;
    return ok({ items: sorted.slice(start, start + query.pageSize), total });
  }

  async append(workspaceId: string, entry: AuditAppendInput) {
    const item: AuditLogEntry & { workspaceId: string } = {
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      ...entry,
      severity: entry.severity ?? "info",
      createdAt: new Date().toISOString(),
    };
    this.store.auditLogs.push(item);
    return ok(undefined);
  }
}
