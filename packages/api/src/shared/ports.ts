import type {
  AuditLogEntry,
  NotificationItem,
  Result,
  WorkspaceMembershipSummary,
} from "@strut/core";
import type { DbError } from "../lib/domain-error";

export interface AuthContextUser {
  id: string;
  name: string;
  email: string;
  status: "active" | "suspended";
  isPlatformAdmin: boolean;
  activeWorkspaceId: string;
  activeWorkspace: WorkspaceMembershipSummary;
  workspaces: WorkspaceMembershipSummary[];
  roles: { id: string; slug: string; name: string }[];
  groups: { id: string; name: string }[];
  effectiveRoleIds?: string[];
  permissions: string[];
  sessionId: string;
}

export interface AuditLogger {
  log(
    entry: Omit<
      AuditLogEntry,
      "id" | "createdAt" | "severity" | "workspaceId"
    > & {
      workspaceId?: string;
      severity?: AuditLogEntry["severity"];
    },
  ): Promise<Result<void, DbError>>;
}

export interface NotificationDispatcher {
  dispatch(
    input: Omit<
      NotificationItem,
      "id" | "readAt" | "createdAt" | "workspaceId"
    > & {
      workspaceId?: string;
    },
  ): Promise<Result<void, DbError>>;
}
