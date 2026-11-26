import { z } from "zod";

export const AppSettingsSchema = z.object({
  appName: z.string(),
  tagline: z.string(),
  allowPublicSignUp: z.boolean(),
  defaultSignupRoleId: z.string(),
  updatedAt: z.string(),
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const PublicAppSettingsSchema = AppSettingsSchema.pick({
  appName: true,
  tagline: true,
  allowPublicSignUp: true,
});
export type PublicAppSettings = z.infer<typeof PublicAppSettingsSchema>;

export const UpdateAppSettingsInputSchema = z.object({
  appName: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(2).max(160).optional(),
  allowPublicSignUp: z.boolean().optional(),
  defaultSignupRoleId: z.string().min(1).optional(),
});

export type UpdateAppSettingsInput = z.infer<
  typeof UpdateAppSettingsInputSchema
>;
