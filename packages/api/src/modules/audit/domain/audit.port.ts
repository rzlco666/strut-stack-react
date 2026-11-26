import type { AuditLogEntry, AuditQuery } from "@strut/core";

export interface AuditRepository {
  list(query: AuditQuery): Promise<{ items: AuditLogEntry[]; total: number }>;
  append(entry: Omit<AuditLogEntry, "id" | "createdAt">): Promise<void>;
}
