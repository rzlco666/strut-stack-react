import type { AuditLogEntry, NotificationItem, Result } from "@strut/core";
import type { DbError } from "../lib/domain-error";

export interface AuthContextUser {
  id: string;
  name: string;
  email: string;
  status: "active" | "suspended";
  roles: { id: string; slug: string; name: string }[];
  groups: { id: string; name: string }[];
  effectiveRoleIds?: string[];
  permissions: string[];
  sessionId: string;
}

export interface AuditLogger {
  log(
    entry: Omit<AuditLogEntry, "id" | "createdAt" | "severity"> & {
      severity?: AuditLogEntry["severity"];
    },
  ): Promise<Result<void, DbError>>;
}

export interface NotificationDispatcher {
  dispatch(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<Result<void, DbError>>;
}
