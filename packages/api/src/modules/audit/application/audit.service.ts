import type { AuditLogEntry, AuditQuery } from "@strut/core";
import type { AuditLogger } from "../../../shared/ports";
import type { AuditRepository } from "../domain/audit.port";

export class AuditService implements AuditLogger {
  constructor(private readonly repo: AuditRepository) {}

  list(query: AuditQuery): Promise<{ items: AuditLogEntry[]; total: number }> {
    return this.repo.list(query);
  }

  log(entry: Omit<AuditLogEntry, "id" | "createdAt">): Promise<void> {
    return this.repo.append(entry);
  }
}
