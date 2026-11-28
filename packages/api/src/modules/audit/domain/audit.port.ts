import type { AuditLogEntry, AuditQuery } from "@strut/core";

export type AuditAppendInput = Omit<
  AuditLogEntry,
  "id" | "createdAt" | "severity"
> & {
  severity?: AuditLogEntry["severity"];
};

export interface AuditRepository {
  list(query: AuditQuery): Promise<{ items: AuditLogEntry[]; total: number }>;
  append(entry: AuditAppendInput): Promise<void>;
}
