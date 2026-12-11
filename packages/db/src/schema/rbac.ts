import type { UserStatus } from "@strut/core";
import {
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tenantRlsPolicy } from "./rls";
import { workspaces } from "./workspaces";

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<UserStatus>().notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    index("workspace_members_user_idx").on(t.userId),
    tenantRlsPolicy("workspace_members", t.workspaceId),
  ],
).enableRLS();

export const roles = pgTable(
  "roles",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("roles_ws_slug_uidx").on(t.workspaceId, t.slug),
    index("roles_ws_idx").on(t.workspaceId),
    tenantRlsPolicy("roles", t.workspaceId),
  ],
).enableRLS();

export const permissions = pgTable("permissions", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  resource: text("resource").notNull(),
  action: text("action").notNull(),
  description: text("description").notNull(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionCode: text("permission_code").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.roleId, t.permissionCode] }),
    tenantRlsPolicy("role_permissions", t.workspaceId),
  ],
).enableRLS();

export const groups = pgTable(
  "groups",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("groups_ws_name_uidx").on(t.workspaceId, t.name),
    index("groups_ws_idx").on(t.workspaceId),
    tenantRlsPolicy("groups", t.workspaceId),
  ],
).enableRLS();

export const userGroups = pgTable(
  "user_groups",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId, t.groupId] }),
    index("user_groups_group_idx").on(t.workspaceId, t.groupId),
    tenantRlsPolicy("user_groups", t.workspaceId),
  ],
).enableRLS();

export const userRoles = pgTable(
  "user_roles",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId, t.roleId] }),
    index("user_roles_role_idx").on(t.workspaceId, t.roleId),
    index("user_roles_user_idx").on(t.userId, t.workspaceId),
    tenantRlsPolicy("user_roles", t.workspaceId),
  ],
).enableRLS();

export const groupRoles = pgTable(
  "group_roles",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.groupId, t.roleId] }),
    index("group_roles_role_idx").on(t.workspaceId, t.roleId),
    tenantRlsPolicy("group_roles", t.workspaceId),
  ],
).enableRLS();
