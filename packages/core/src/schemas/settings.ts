import { z } from "zod";
import { scopedIdSchema, withAtLeastOneField } from "./query-coercion";

export const AppSettingsSchema = z.object({
  appName: z.string(),
  tagline: z.string(),
  supportEmail: z.string().default("ops@strut.dev"),
  glassIntensity: z.enum(["subtle", "liquid", "spatial"]).default("liquid"),
  allowPublicSignUp: z.boolean(),
  defaultSignupRoleId: z.string(),
  minPasswordLength: z.number().int().min(6).max(32).default(8),
  sessionTtlHours: z.number().int().min(1).max(720).default(168),
  maintenanceMode: z.boolean().default(false),
  updatedAt: z.string(),
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const PublicAppSettingsSchema = AppSettingsSchema.pick({
  appName: true,
  tagline: true,
  allowPublicSignUp: true,
  glassIntensity: true,
  maintenanceMode: true,
});
export type PublicAppSettings = z.infer<typeof PublicAppSettingsSchema>;

export const UpdateAppSettingsInputSchema = withAtLeastOneField({
  appName: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(2).max(160).optional(),
  supportEmail: z.email().optional(),
  glassIntensity: z.enum(["subtle", "liquid", "spatial"]).optional(),
  allowPublicSignUp: z.boolean().optional(),
  defaultSignupRoleId: scopedIdSchema.optional(),
  minPasswordLength: z.number().int().min(6).max(32).optional(),
  sessionTtlHours: z.number().int().min(1).max(720).optional(),
  maintenanceMode: z.boolean().optional(),
});

export type UpdateAppSettingsInput = z.infer<
  typeof UpdateAppSettingsInputSchema
>;

export const ApiKeyDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  scopes: z.array(z.string()),
  createdBy: z.string(),
  lastUsedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type ApiKeyDto = z.infer<typeof ApiKeyDtoSchema>;

export const CreateApiKeyInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  scopes: z.array(scopedIdSchema).min(1).max(10),
});
export type CreateApiKeyInput = z.infer<typeof CreateApiKeyInputSchema>;

export interface CreateApiKeyResponse {
  key: ApiKeyDto;
  secret: string;
}
