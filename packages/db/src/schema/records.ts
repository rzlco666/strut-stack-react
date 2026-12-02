import type { StrutRecord } from "@strut/core";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tenantRlsPolicy } from "./rls";
import { workspaces } from "./workspaces";

export const records = pgTable(
  "records",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    status: text("status")
      .$type<StrutRecord["status"]>()
      .notNull()
      .default("draft"),
    priority: text("priority")
      .$type<StrutRecord["priority"]>()
      .notNull()
      .default("medium"),
    category: text("category")
      .$type<StrutRecord["category"]>()
      .notNull()
      .default("operations"),
    amountCents: integer("amount_cents").notNull().default(0),
    ownerName: text("owner_name").notNull(),
    department: text("department").notNull().default("General"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    dueDate: timestamp("due_date", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("records_ws_code_uidx").on(t.workspaceId, t.code),
    index("records_ws_status_idx").on(t.workspaceId, t.status),
    index("records_ws_priority_idx").on(t.workspaceId, t.priority),
    index("records_ws_category_idx").on(t.workspaceId, t.category),
    index("records_ws_created_idx").on(t.workspaceId, t.createdAt),
    index("records_ws_amount_idx").on(t.workspaceId, t.amountCents),
    tenantRlsPolicy("records", t.workspaceId),
  ],
).enableRLS();

export const recordComments = pgTable(
  "record_comments",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    recordId: text("record_id")
      .notNull()
      .references(() => records.id, { onDelete: "cascade" }),
    authorId: text("author_id").notNull(),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("record_comments_ws_rec_idx").on(
      t.workspaceId,
      t.recordId,
      t.createdAt,
    ),
    tenantRlsPolicy("record_comments", t.workspaceId),
  ],
).enableRLS();

export const savedViews = pgTable(
  "saved_views",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    resource: text("resource").notNull().default("records"),
    filters: jsonb("filters")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("saved_views_ws_user_idx").on(t.workspaceId, t.userId, t.createdAt),
    tenantRlsPolicy("saved_views", t.workspaceId),
  ],
).enableRLS();
