import { z } from "zod";
import {
  DeeplinkEntityTypeSchema,
  isSafeInternalDeeplink,
  NotificationActionMetaSchema,
  NotificationCategorySchema,
} from "../deeplinks";

export const NotificationTypeSchema = z.enum([
  "info",
  "success",
  "warning",
  "security",
]);

export const NotificationItemSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  titleKey: z.string(),
  bodyParams: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .nullable(),
  type: NotificationTypeSchema,
  category: NotificationCategorySchema.default("system"),
  actorId: z.string().nullable().default(null),
  actorName: z.string().nullable().default(null),
  entityType: DeeplinkEntityTypeSchema.nullable().default(null),
  entityId: z.string().nullable().default(null),
  actionUrl: z
    .string()
    .refine((v) => isSafeInternalDeeplink(v), "Invalid internal deeplink")
    .nullable()
    .default(null),
  actionMeta: NotificationActionMetaSchema.nullable().default(null),
  readAt: z.string().nullable(),
  archivedAt: z.string().nullable().default(null),
  snoozedUntil: z.string().nullable().default(null),
  createdAt: z.string(),
});

export type NotificationItem = z.infer<typeof NotificationItemSchema>;

export const NotificationListQuerySchema = z.object({
  scope: z.enum(["active", "all"]).catch("active").default("active"),
  category: NotificationCategorySchema.optional().catch(undefined),
  unreadOnly: z.coerce.boolean().optional().catch(undefined),
  includeArchived: z.coerce.boolean().optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(50).default(50),
});

export type NotificationListQuery = z.infer<typeof NotificationListQuerySchema>;

export const NotificationSnoozeInputSchema = z.object({
  preset: z.enum(["1h", "tomorrow", "next_week"]),
});

export type NotificationSnoozeInput = z.infer<
  typeof NotificationSnoozeInputSchema
>;
