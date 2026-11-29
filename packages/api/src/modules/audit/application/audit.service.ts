import type { AuditQuery } from "@strut/core";
import type { AuditLogger } from "../../../shared/ports";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class AuditService implements AuditLogger {
  constructor(private readonly repo: AuditRepository) {}

  list(query: AuditQuery) {
    return this.repo.list(query);
  }

  log(entry: AuditAppendInput) {
    return this.repo.append(entry);
  }
}
