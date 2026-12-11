import type { WorkspaceItem } from "@strut/core";
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  plan: text("plan")
    .$type<WorkspaceItem["plan"]>()
    .notNull()
    .default("enterprise"),
  domain: text("domain").notNull(),
  domainVerified: boolean("domain_verified").notNull().default(true),
  region: text("region").notNull().default("us-east-1"),
  seatLimit: integer("seat_limit").notNull().default(50),
  recordLimit: integer("record_limit").notNull().default(5000),
  webhookLimit: integer("webhook_limit").notNull().default(20),
  recordNextSeq: integer("record_next_seq").notNull().default(1),
  approvalNextSeq: integer("approval_next_seq").notNull().default(1),
  authzVersion: integer("authz_version").notNull().default(0),
  status: text("status")
    .$type<WorkspaceItem["status"]>()
    .notNull()
    .default("active"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
