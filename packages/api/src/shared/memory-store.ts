import type {
  ApiKeyDto,
  ApprovalItem,
  AppSettings,
  AuditLogEntry,
  NotificationItem,
  NotificationPrefs,
  RecordComment,
  SavedView,
  StrutRecord,
  UserStatus,
  WebhookDeliveryItem,
  WebhookEndpointItem,
  WorkspaceItem,
} from "@strut/core";
import {
  buildSeedRecords,
  SEED_GROUPS,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS,
  SEED_USERS,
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
  department?: string | null;
  jobTitle?: string | null;
  createdAt: string;
}

export interface MemoryApiKey extends ApiKeyDto {
  keyHash: string;
}

export interface MemorySession {
  id: string;
  token: string;
  userId: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface MemoryRole {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
}

export interface MemoryGroup {
  id: string;
  name: string;
  description: string | null;
  memberIds: string[];
  roleIds: string[];
  createdAt: string;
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
  sessions: MemorySession[] = [];
  roles: MemoryRole[] = [];
  permissions = [...SEED_PERMISSIONS];
  userRoles = new Map<string, Set<string>>();
  groups: MemoryGroup[] = [];
  records: StrutRecord[] = [];
  recordComments: RecordComment[] = [];
  savedViews: SavedView[] = [];
  auditLogs: AuditLogEntry[] = [];
  notifications: NotificationItem[] = [];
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
  webhookDeliveries: WebhookDeliveryItem[] = SEED_WEBHOOK_DELIVERIES.map(
    (d) => ({ ...d }),
  );
  settings: AppSettings = { ...SEED_SETTINGS };
  recordSeq = 60;
  approvalSeq = 1006;

  constructor() {
    this.roles = SEED_ROLES.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: [...r.permissions],
    }));

    this.groups = SEED_GROUPS.map((g) => ({
      id: g.id,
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
        department: u.department,
        jobTitle: u.jobTitle,
        createdAt: "2026-11-01T00:00:00.000Z",
      });
      this.userRoles.set(u.id, new Set(u.roleIds));
      for (const gid of u.groupIds) {
        this.groups.find((g) => g.id === gid)?.memberIds.push(u.id);
      }
    }

    this.records = buildSeedRecords();
    this.auditLogs.push({
      id: "aud_seed_1",
      actorId: "usr_admin",
      actorEmail: "admin@strut.dev",
      action: "seed.init",
      resource: "system",
      targetId: "default",
      severity: "info",
      ipAddress: "127.0.0.1",
      metadata: { count: this.records.length },
      createdAt: "2026-11-01T00:00:00.000Z",
    });
    this.notifications.push({
      id: "ntf_seed_1",
      userId: "usr_admin",
      titleKey: "notifications.welcome",
      bodyParams: { appName: this.settings.appName },
      type: "info",
      readAt: null,
      createdAt: "2026-11-01T00:00:00.000Z",
    });
  }
}
