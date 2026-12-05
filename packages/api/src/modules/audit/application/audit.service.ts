import { type AuditQuery, err, ok } from "@strut/core";
import { getTenantContext } from "../../../lib/tenant-context";
import type { AuditLogger } from "../../../shared/ports";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class AuditService implements AuditLogger {
  constructor(private readonly repo: AuditRepository) {}

  list(workspaceId: string, query: AuditQuery) {
    return this.repo.list(workspaceId, query);
  }

  async findById(workspaceId: string, id: string) {
    const res = await this.repo.findById(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({
        type: "NOT_FOUND",
        message: "Audit entry not found",
      } as const);
    }
    return ok(res.data);
  }

  log(entry: AuditAppendInput) {
    const ctx = getTenantContext();
    const workspaceId = entry.workspaceId ?? ctx?.workspaceId ?? "ws_acme";
    const ipAddress = entry.ipAddress ?? ctx?.ipAddress ?? null;
    const metadata =
      ctx?.isPlatformAdmin && entry.metadata !== null
        ? { ...entry.metadata, actorIsPlatformAdmin: true }
        : entry.metadata;
    return this.repo.append(workspaceId, { ...entry, ipAddress, metadata });
  }
}
