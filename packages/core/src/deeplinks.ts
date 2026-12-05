import { z } from "zod";

export const DEEPLINK_ENTITY_TYPES = [
  "record",
  "approval",
  "audit",
  "webhook",
  "user",
  "group",
  "role",
  "workspace",
  "settings",
  "profile",
  "navigation",
] as const;

export const DeeplinkEntityTypeSchema = z.enum(DEEPLINK_ENTITY_TYPES);
export type DeeplinkEntityType = z.infer<typeof DeeplinkEntityTypeSchema>;

export const NOTIFICATION_CATEGORIES = [
  "approvals",
  "records",
  "security",
  "webhooks",
  "system",
] as const;

export const NotificationCategorySchema = z.enum(NOTIFICATION_CATEGORIES);
export type NotificationCategory = z.infer<typeof NotificationCategorySchema>;

export const NotificationQuickActionSchema = z.enum(["approve", "reject"]);
export type NotificationQuickAction = z.infer<
  typeof NotificationQuickActionSchema
>;

export const NotificationActionMetaSchema = z.object({
  tab: z.string().optional(),
  deliveryId: z.string().optional(),
  approvalId: z.string().optional(),
  quickActions: z.array(NotificationQuickActionSchema).optional(),
});
export type NotificationActionMeta = z.infer<
  typeof NotificationActionMetaSchema
>;

const ENTITY_ROUTE_MAP: Record<DeeplinkEntityType, string> = {
  record: "/dashboard/data",
  approval: "/dashboard/approvals",
  audit: "/dashboard/audit",
  webhook: "/dashboard/webhooks",
  user: "/dashboard/users",
  group: "/dashboard/groups",
  role: "/dashboard/rbac",
  workspace: "/dashboard/workspaces",
  settings: "/dashboard/settings",
  profile: "/dashboard/profile",
  navigation: "/dashboard/settings",
};

export const REQUIRED_PERMISSION_BY_ENTITY: Record<
  DeeplinkEntityType,
  string | null
> = {
  record: "records:read",
  approval: "approvals:read",
  audit: "audit:read",
  webhook: "webhooks:read",
  user: "users:read",
  group: "groups:read",
  role: "rbac:read",
  workspace: "workspaces:read",
  settings: "settings:read",
  navigation: "settings:read",
  profile: null,
};

export function isSafeInternalDeeplink(
  url: string | null | undefined,
): url is string {
  if (!url) return false;
  return (
    url.startsWith("/dashboard") &&
    !url.startsWith("//") &&
    !url.includes("://")
  );
}

export function buildEntityLink(target: {
  entityType: DeeplinkEntityType;
  entityId?: string | null;
  tab?: string;
  workspaceId?: string;
  extra?: Record<string, string>;
}): string {
  const basePath = ENTITY_ROUTE_MAP[target.entityType];
  const params = new URLSearchParams();
  if (target.workspaceId) params.set("ws", target.workspaceId);
  if (target.entityId) params.set("focus", target.entityId);
  const resolvedTab =
    target.tab ??
    (target.entityType === "navigation" ? "navigation" : undefined);
  if (resolvedTab) params.set("tab", resolvedTab);
  if (target.extra) {
    for (const [k, v] of Object.entries(target.extra)) {
      if (v) params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
