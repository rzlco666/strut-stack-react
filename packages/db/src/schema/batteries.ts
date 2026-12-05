import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { roles } from "./rbac";
import { tenantRlsPolicy } from "./rls";
import { workspaces } from "./workspaces";

export type StrutJobStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "dead";

export const strutJobs = pgTable(
  "strut_jobs",
  {
    id: text("id").primaryKey(),
    queue: text("queue").notNull().default("default"),
    name: text("name").notNull(),
    payload: jsonb("payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    status: text("status").$type<StrutJobStatus>().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by"),
    lastError: text("last_error"),
    cronKey: text("cron_key"),
    workspaceId: text("workspace_id").references(() => workspaces.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("strut_jobs_queue_status_run_at_idx").on(t.queue, t.status, t.runAt),
    index("strut_jobs_cron_key_idx").on(t.cronKey),
  ],
);

export const strutRateLimits = pgTable(
  "strut_rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("strut_rate_limits_reset_at_idx").on(t.resetAt)],
);

export const strutCache = pgTable(
  "strut_cache",
  {
    key: text("key").primaryKey(),
    value: jsonb("value").$type<unknown>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("strut_cache_expires_at_idx").on(t.expiresAt)],
);

export const strutWorkspaceInvites = pgTable(
  "strut_workspace_invites",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    invitedBy: text("invited_by").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("strut_workspace_invites_token_hash_uidx").on(t.tokenHash),
    index("strut_workspace_invites_ws_email_idx").on(t.workspaceId, t.email),
    tenantRlsPolicy("strut_workspace_invites", t.workspaceId),
  ],
).enableRLS();
