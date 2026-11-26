import { z } from "zod";

export const NotificationTypeSchema = z.enum([
  "info",
  "success",
  "warning",
  "security",
]);

export const NotificationItemSchema = z.object({
  id: z.string(),
  userId: z.string(),
  titleKey: z.string(),
  bodyParams: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .nullable(),
  type: NotificationTypeSchema,
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

export type NotificationItem = z.infer<typeof NotificationItemSchema>;
