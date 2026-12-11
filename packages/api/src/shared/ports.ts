import type {
  AuditLogEntry,
  NotificationItem,
  Result,
  WorkspaceMembershipSummary,
} from "@strut/core";
import type { DomainError } from "../lib/domain-error";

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
  maintenanceMode: boolean;
  sessionId: string;
}

export type AuthEnv = {
  Variables: {
    authUser: AuthContextUser;
    requestId?: string;
  };
};

export interface AuditLogger {
  log(
    entry: Omit<
      AuditLogEntry,
      "id" | "createdAt" | "severity" | "workspaceId"
    > & {
      workspaceId?: string;
      severity?: AuditLogEntry["severity"];
    },
  ): Promise<Result<void, DomainError>>;
}

export interface NotificationDispatchInput {
  workspaceId?: string;
  userId: string;
  titleKey: string;
  bodyParams: Record<string, string | number> | null;
  type: NotificationItem["type"];
  category?: NotificationItem["category"];
  actorId?: string | null;
  actorName?: string | null;
  entityType?: NotificationItem["entityType"];
  entityId?: string | null;
  actionUrl?: string | null;
  actionMeta?: NotificationItem["actionMeta"];
  prefKey?: "securityAlerts" | "recordUpdates" | "roleChanges" | "systemDigest";
}

export interface NotificationDispatcher {
  dispatch(
    input: NotificationDispatchInput,
  ): Promise<Result<void, DomainError>>;
}

export interface WebhookEmitter {
  emitEvent(
    workspaceId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ): Promise<void>;
}

export function logActorAudit(
  audit: AuditLogger,
  actor: AuthContextUser,
  entry: {
    workspaceId?: string;
    action: string;
    resource: string;
    targetId: string | null;
    severity?: AuditLogEntry["severity"];
    metadata: Record<string, unknown> | null;
  },
) {
  return audit.log({
    workspaceId: entry.workspaceId ?? actor.activeWorkspaceId,
    actorId: actor.id,
    actorEmail: actor.email,
    action: entry.action,
    resource: entry.resource,
    targetId: entry.targetId,
    ...(entry.severity !== undefined ? { severity: entry.severity } : {}),
    metadata: entry.metadata,
  });
}
