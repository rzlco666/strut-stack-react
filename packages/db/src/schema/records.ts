import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const records = pgTable("records", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().default("ws_core"),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  priority: text("priority").notNull().default("medium"),
  category: text("category").notNull().default("operations"),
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
});

export const recordComments = pgTable("record_comments", {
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
});

export const savedViews = pgTable("saved_views", {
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
});
