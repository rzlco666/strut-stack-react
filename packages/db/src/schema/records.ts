import type { StrutRecord } from "@strut/core";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const records = pgTable(
  "records",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("ws_core"),
    code: text("code").notNull().unique(),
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
    index("records_ws_idx").on(t.workspaceId),
    index("records_status_idx").on(t.status),
    index("records_priority_idx").on(t.priority),
    index("records_category_idx").on(t.category),
    index("records_created_idx").on(t.createdAt),
    index("records_amount_idx").on(t.amountCents),
  ],
);

export const recordComments = pgTable(
  "record_comments",
  {
    id: text("id").primaryKey(),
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
  (t) => [index("record_comments_rec_idx").on(t.recordId, t.createdAt)],
);

export const savedViews = pgTable(
  "saved_views",
  {
    id: text("id").primaryKey(),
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
  (t) => [index("saved_views_user_idx").on(t.userId, t.createdAt)],
);
