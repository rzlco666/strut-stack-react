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
      if (
        query.action &&
        !a.action.toLowerCase().includes(query.action.toLowerCase())
      ) {
        return false;
      }
      if (query.actorId && a.actorId !== query.actorId) return false;
      if (query.targetId && a.targetId !== query.targetId) return false;
      if (query.dateFrom && a.createdAt < `${query.dateFrom}T00:00:00.000Z`) {
        return false;
      }
      if (query.dateTo && a.createdAt > `${query.dateTo}T23:59:59.999Z`) {
        return false;
      }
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

  async findById(workspaceId: string, id: string) {
    const found =
      this.store.auditLogs.find(
        (a) => a.workspaceId === workspaceId && a.id === id,
      ) ?? null;
    return ok(found);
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
