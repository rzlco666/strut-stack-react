import type { AuditLogEntry, AuditQuery, Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export type AuditAppendInput = Omit<
  AuditLogEntry,
  "id" | "createdAt" | "severity"
> & {
  severity?: AuditLogEntry["severity"];
};

export interface AuditRepository {
  list(
    query: AuditQuery,
  ): Promise<Result<{ items: AuditLogEntry[]; total: number }, DbError>>;
  append(entry: AuditAppendInput): Promise<Result<void, DbError>>;
}
