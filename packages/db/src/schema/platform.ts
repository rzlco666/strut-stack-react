import type { AppSettings, AuditLogEntry } from "@strut/core";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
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
    index("audit_created_idx").on(t.createdAt),
    index("audit_resource_idx").on(t.resource),
    index("audit_actor_idx").on(t.actorId),
    index("audit_severity_idx").on(t.severity),
  ],
);

export const appSettings = pgTable("app_settings", {
  id: text("id").primaryKey(),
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
});

export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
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
  (t) => [index("api_keys_created_idx").on(t.createdAt)],
);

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
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    titleKey: text("title_key").notNull(),
    bodyParams: jsonb("body_params").$type<Record<
      string,
      string | number
    > | null>(),
    type: text("type").notNull().default("info"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("notifications_user_created_idx").on(t.userId, t.createdAt)],
);
