import type { AuditLogEntry, NotificationItem } from "@strut/core";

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
  ): Promise<void>;
}

export interface NotificationDispatcher {
  dispatch(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<void>;
}
