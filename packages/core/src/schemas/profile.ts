import { z } from "zod";
import { partialWithAtLeastOneField } from "./query-coercion";

export const UpdateProfileInputSchema = partialWithAtLeastOneField(
  z.object({
    name: z.string().trim().min(2).max(100),
    department: z.string().trim().max(80).nullable(),
    jobTitle: z.string().trim().max(80).nullable(),
  }),
);

export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

export const NotificationPrefsSchema = z.object({
  securityAlerts: z.boolean(),
  recordUpdates: z.boolean(),
  roleChanges: z.boolean(),
  systemDigest: z.boolean(),
});
export type NotificationPrefs = z.infer<typeof NotificationPrefsSchema>;

export const UpdateNotificationPrefsInputSchema = partialWithAtLeastOneField(
  NotificationPrefsSchema,
);
export type UpdateNotificationPrefsInput = z.infer<
  typeof UpdateNotificationPrefsInputSchema
>;

export const ChangePasswordInputSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;

export const ActiveSessionDtoSchema = z.object({
  id: z.string(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  expiresAt: z.string(),
  createdAt: z.string(),
  isCurrent: z.boolean(),
});

export type ActiveSessionDto = z.infer<typeof ActiveSessionDtoSchema>;
