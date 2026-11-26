import { z } from "zod";

export const UpdateProfileInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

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
