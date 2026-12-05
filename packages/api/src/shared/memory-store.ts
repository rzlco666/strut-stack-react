import type {
  ApiKeyDto,
  ApprovalItem,
  AppSettings,
  AuditLogEntry,
  NotificationItem,
  NotificationPrefs,
  PersonalNavOverride,
  RecordComment,
  SavedView,
  StrutRecord,
  UserStatus,
  WebhookDeliveryItem,
  WebhookEndpointItem,
  WorkspaceItem,
  WorkspaceNavConfig,
} from "@strut/core";
import {
  buildSeedRecords,
  SEED_GROUPS,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS_BY_WORKSPACE,
  SEED_USERS,
  SEED_WORKSPACE_MEMBERS,
} from "@strut/db/seed-data";
import {
  SEED_APPROVALS,
  SEED_WEBHOOK_DELIVERIES,
  SEED_WEBHOOKS,
  SEED_WORKSPACES,
} from "@strut/db/seed-enterprise";

export interface MemoryUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  status: UserStatus;
  isPlatformAdmin: boolean;
  department?: string | null;
  jobTitle?: string | null;
  createdAt: string;
}

export interface MemoryWorkspaceMember {
  workspaceId: string;
  userId: string;
  status: UserStatus;
  joinedAt: string;
}

export interface MemoryApiKey extends ApiKeyDto {
  workspaceId: string;
  keyHash: string;
}

export interface MemorySession {
  id: string;
  token: string;
  userId: string;
  activeWorkspaceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface MemoryRole {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
}

export interface MemoryGroup {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  memberIds: string[];
  roleIds: string[];
  createdAt: string;
}

export interface MemoryRecordComment extends RecordComment {
  workspaceId: string;
}

export interface MemorySavedView extends SavedView {
  workspaceId: string;
}

export interface MemoryAuditLog extends AuditLogEntry {
  workspaceId: string;
}

export interface MemoryNotification extends NotificationItem {
  workspaceId: string;
}

export interface MemoryWebhookDelivery extends WebhookDeliveryItem {
  workspaceId: string;
}

const cachedSeedHashes = new Map<string, string>();
function getSeedHash(plain: string): string {
  const existing = cachedSeedHashes.get(plain);
  if (existing) return existing;
  const hashed = Bun.password.hashSync(plain, {
    algorithm: "bcrypt",
    cost: 4,
  });
  cachedSeedHashes.set(plain, hashed);
  return hashed;
}

export class MemoryStore {
  users: MemoryUser[] = [];
  workspaceMembers: MemoryWorkspaceMember[] = [];
  sessions: MemorySession[] = [];
  roles: MemoryRole[] = [];
  permissions = [...SEED_PERMISSIONS];
  // Keyed by `${workspaceId}:${userId}`
  userRoles = new Map<string, Set<string>>();
  groups: MemoryGroup[] = [];
  records: StrutRecord[] = [];
  recordComments: MemoryRecordComment[] = [];
  savedViews: MemorySavedView[] = [];
  auditLogs: MemoryAuditLog[] = [];
  notifications: MemoryNotification[] = [];
  notificationPrefs = new Map<string, NotificationPrefs>();
  apiKeys: MemoryApiKey[] = [];
  workspaces: Omit<
    WorkspaceItem,
    "usedSeats" | "usedRecords" | "usedWebhooks" | "usedApiKeys"
  >[] = SEED_WORKSPACES.map((w) => ({ ...w }));
  approvals: ApprovalItem[] = SEED_APPROVALS.map((a) => ({ ...a }));
  webhooks: WebhookEndpointItem[] = SEED_WEBHOOKS.map((w) => ({
    ...w,
    events: [...w.events],
  }));
  webhookDeliveries: MemoryWebhookDelivery[] = SEED_WEBHOOK_DELIVERIES.map(
    (d) => ({ ...d }),
  );
  settingsByWorkspace = new Map<string, AppSettings>();
  workspaceNavigation = new Map<
    string,
    { config: WorkspaceNavConfig; updatedBy: string | null; updatedAt: string }
  >();
  // Keyed by `${workspaceId}:${userId}`
  userNavigationPrefs = new Map<
    string,
    { override: PersonalNavOverride; updatedAt: string }
  >();
  recordSeqByWs = new Map<string, number>([
    ["ws_acme", 18],
    ["ws_nova", 18],
    ["ws_karya", 12],
  ]);
  approvalSeqByWs = new Map<string, number>([
    ["ws_acme", 2],
    ["ws_nova", 1],
    ["ws_karya", 1],
  ]);

  constructor() {
    this.roles = SEED_ROLES.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: [...r.permissions],
    }));

    this.groups = SEED_GROUPS.map((g) => ({
      id: g.id,
      workspaceId: g.workspaceId,
      name: g.name,
      description: g.description,
      memberIds: [],
      roleIds: [...g.roleIds],
      createdAt: "2026-11-01T00:00:00.000Z",
    }));

    for (const u of SEED_USERS) {
      this.users.push({
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: getSeedHash(u.passwordPlain),
        status: u.status,
        isPlatformAdmin: u.isPlatformAdmin,
        department: u.department,
        jobTitle: u.jobTitle,
        createdAt: "2026-11-01T00:00:00.000Z",
      });
    }

    for (const m of SEED_WORKSPACE_MEMBERS) {
      this.workspaceMembers.push({
        workspaceId: m.workspaceId,
        userId: m.userId,
        status: m.status,
        joinedAt: "2026-11-01T00:00:00.000Z",
      });
      this.userRoles.set(`${m.workspaceId}:${m.userId}`, new Set(m.roleIds));
      for (const gid of m.groupIds) {
        this.groups
          .find((g) => g.id === gid && g.workspaceId === m.workspaceId)
          ?.memberIds.push(m.userId);
      }
    }

    for (const s of SEED_SETTINGS_BY_WORKSPACE) {
      this.settingsByWorkspace.set(s.id, { ...s });
    }

    this.records = buildSeedRecords();
    for (const ws of this.workspaces) {
      this.auditLogs.push({
        id: `aud_seed_${ws.id}`,
        workspaceId: ws.id,
        actorId: "usr_platform_admin",
        actorEmail: "platform.admin@strut.dev",
        action: "seed.init",
        resource: "system",
        targetId: ws.id,
        severity: "info",
        ipAddress: "127.0.0.1",
        metadata: { workspace: ws.name },
        createdAt: "2026-11-01T00:00:00.000Z",
      });
    }
    this.notifications.push(
      {
        id: "ntf_seed_acme",
        workspaceId: "ws_acme",
        userId: "usr_multi_tenant",
        titleKey: "notifications.welcome",
        bodyParams: { appName: "Acme Logistics" },
        type: "info",
        category: "system",
        actorId: null,
        actorName: null,
        entityType: "workspace",
        entityId: "ws_acme",
        actionUrl: "/dashboard/workspaces?focus=ws_acme",
        actionMeta: null,
        readAt: null,
        archivedAt: null,
        snoozedUntil: null,
        createdAt: "2026-11-01T00:00:00.000Z",
      },
      {
        id: "ntf_seed_nova",
        workspaceId: "ws_nova",
        userId: "usr_multi_tenant",
        titleKey: "notifications.welcome",
        bodyParams: { appName: "Nova Fintech" },
        type: "info",
        category: "system",
        actorId: null,
        actorName: null,
        entityType: "workspace",
        entityId: "ws_nova",
        actionUrl: "/dashboard/workspaces?focus=ws_nova",
        actionMeta: null,
        readAt: null,
        archivedAt: null,
        snoozedUntil: null,
        createdAt: "2026-11-01T00:00:00.000Z",
      },
    );
  }
}
