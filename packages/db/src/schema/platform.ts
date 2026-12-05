import type {
  AppSettings,
  AuditLogEntry,
  DeeplinkEntityType,
  NotificationActionMeta,
  NotificationCategory,
  NotificationItem,
  PersonalNavOverride,
  WorkspaceNavConfig,
} from "@strut/core";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tenantRlsPolicy } from "./rls";
import { workspaces } from "./workspaces";

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    actorId: text("actor_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    resource: text("resource").notNull(),
    targetId: text("target_id"),
    severity: text("severity")
      .$type<AuditLogEntry["severity"]>()
      .notNull()
      .default("info"),
    ipAddress: text("ip_address"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_ws_created_idx").on(t.workspaceId, t.createdAt),
    index("audit_ws_resource_idx").on(t.workspaceId, t.resource),
    index("audit_ws_actor_idx").on(t.workspaceId, t.actorId),
    index("audit_ws_severity_idx").on(t.workspaceId, t.severity),
    tenantRlsPolicy("audit_logs", t.workspaceId),
  ],
).enableRLS();

export const appSettings = pgTable(
  "app_settings",
  {
    id: text("id")
      .primaryKey()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    appName: text("app_name").notNull(),
    tagline: text("tagline").notNull(),
    supportEmail: text("support_email").notNull().default("ops@strut.dev"),
    glassIntensity: text("glass_intensity")
      .$type<AppSettings["glassIntensity"]>()
      .notNull()
      .default("liquid"),
    allowPublicSignUp: boolean("allow_public_sign_up").notNull().default(true),
    defaultSignupRoleId: text("default_signup_role_id").notNull(),
    minPasswordLength: integer("min_password_length").notNull().default(8),
    sessionTtlHours: integer("session_ttl_hours").notNull().default(168),
    maintenanceMode: boolean("maintenance_mode").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [tenantRlsPolicy("app_settings", t.id)],
).enableRLS();

export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    keyHash: text("key_hash").notNull(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default([]),
    createdBy: text("created_by").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("api_keys_ws_created_idx").on(t.workspaceId, t.createdAt),
    tenantRlsPolicy("api_keys", t.workspaceId),
  ],
).enableRLS();

export const notificationPrefs = pgTable("notification_prefs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  securityAlerts: boolean("security_alerts").notNull().default(true),
  recordUpdates: boolean("record_updates").notNull().default(true),
  roleChanges: boolean("role_changes").notNull().default(true),
  systemDigest: boolean("system_digest").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    titleKey: text("title_key").notNull(),
    bodyParams: jsonb("body_params").$type<Record<
      string,
      string | number
    > | null>(),
    type: text("type")
      .$type<NotificationItem["type"]>()
      .notNull()
      .default("info"),
    category: text("category")
      .$type<NotificationCategory>()
      .notNull()
      .default("system"),
    actorId: text("actor_id"),
    actorName: text("actor_name"),
    entityType: text("entity_type").$type<DeeplinkEntityType>(),
    entityId: text("entity_id"),
    actionUrl: text("action_url"),
    actionMeta: jsonb("action_meta").$type<NotificationActionMeta | null>(),
    readAt: timestamp("read_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    snoozedUntil: timestamp("snoozed_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_ws_user_created_idx").on(
      t.workspaceId,
      t.userId,
      t.createdAt,
    ),
    index("notifications_user_unread_idx").on(t.userId, t.readAt, t.createdAt),
    tenantRlsPolicy("notifications", t.workspaceId),
  ],
).enableRLS();

export const workspaceNavigation = pgTable(
  "workspace_navigation",
  {
    workspaceId: text("workspace_id")
      .primaryKey()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    config: jsonb("config").$type<WorkspaceNavConfig>().notNull(),
    updatedBy: text("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [tenantRlsPolicy("workspace_navigation", t.workspaceId)],
).enableRLS();

export const userNavigationPrefs = pgTable(
  "user_navigation_prefs",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    override: jsonb("override").$type<PersonalNavOverride>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    tenantRlsPolicy("user_navigation_prefs", t.workspaceId),
  ],
).enableRLS();
