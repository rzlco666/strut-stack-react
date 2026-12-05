import type { AuditLogEntry, AuditQuery, Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export type AuditAppendInput = Omit<
  AuditLogEntry,
  "id" | "createdAt" | "severity"
> & {
  workspaceId?: string;
  severity?: AuditLogEntry["severity"];
};

export interface AuditRepository {
  list(
    workspaceId: string,
    query: AuditQuery,
  ): Promise<Result<{ items: AuditLogEntry[]; total: number }, DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<AuditLogEntry | null, DbError>>;
  append(
    workspaceId: string,
    entry: AuditAppendInput,
  ): Promise<Result<void, DbError>>;
}
