import type { AuditQuery } from "@strut/core";
import { getTenantContext } from "../../../lib/tenant-context";
import type { AuditLogger } from "../../../shared/ports";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class AuditService implements AuditLogger {
  constructor(private readonly repo: AuditRepository) {}

  list(workspaceId: string, query: AuditQuery) {
    return this.repo.list(workspaceId, query);
  }

  log(entry: AuditAppendInput) {
    const ctx = getTenantContext();
    const workspaceId = entry.workspaceId ?? ctx?.workspaceId ?? "ws_acme";
    const metadata =
      ctx?.isPlatformAdmin && entry.metadata !== null
        ? { ...entry.metadata, actorIsPlatformAdmin: true }
        : entry.metadata;
    return this.repo.append(workspaceId, { ...entry, metadata });
  }
}
