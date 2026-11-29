import type {
  ApprovalItem,
  WebhookEndpointItem,
  WorkspaceItem,
} from "@strut/core";
import {
  boolean,
  index,
  integer,
  jsonb,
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

export const approvalRequests = pgTable(
  "approval_requests",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("ws_core"),
    code: text("code").notNull().unique(),
    title: text("title").notNull(),
    type: text("type").notNull(),
    status: text("status")
      .$type<ApprovalItem["status"]>()
      .notNull()
      .default("pending"),
    priority: text("priority")
      .$type<ApprovalItem["priority"]>()
      .notNull()
      .default("medium"),
    requesterId: text("requester_id").notNull(),
    requesterName: text("requester_name").notNull(),
    assigneeRoleId: text("assignee_role_id").notNull().default("role_admin"),
    targetResource: text("target_resource").notNull(),
    targetId: text("target_id").notNull(),
    payloadBefore: jsonb("payload_before").$type<Record<string, unknown>>(),
    payloadAfter: jsonb("payload_after").$type<Record<string, unknown>>(),
    decisionNote: text("decision_note"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    slaDueAt: timestamp("sla_due_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("approvals_ws_status_idx").on(t.workspaceId, t.status),
    index("approvals_created_idx").on(t.createdAt),
  ],
);

export const webhookEndpoints = pgTable(
  "webhook_endpoints",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("ws_core"),
    name: text("name").notNull(),
    url: text("url").notNull(),
    secret: text("secret").notNull(),
    events: jsonb("events").$type<string[]>().notNull(),
    status: text("status")
      .$type<WebhookEndpointItem["status"]>()
      .notNull()
      .default("active"),
    description: text("description"),
    lastDeliveryAt: timestamp("last_delivery_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("webhooks_ws_idx").on(t.workspaceId)],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: text("id").primaryKey(),
    endpointId: text("endpoint_id")
      .notNull()
      .references(() => webhookEndpoints.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    statusCode: integer("status_code").notNull(),
    latencyMs: integer("latency_ms").notNull(),
    success: boolean("success").notNull(),
    attemptCount: integer("attempt_count").notNull().default(1),
    requestHeaders: jsonb("request_headers").$type<Record<string, string>>(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    responseBody: text("response_body"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("webhook_deliveries_ep_idx").on(t.endpointId, t.createdAt)],
);
