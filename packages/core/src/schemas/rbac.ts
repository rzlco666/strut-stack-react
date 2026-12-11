import { z } from "zod";
import { withAtLeastOneField } from "./query-coercion";

export const PermissionDtoSchema = z.object({
  id: z.string(),
  code: z.string(),
  resource: z.string(),
  action: z.string(),
  description: z.string(),
});

export type PermissionDto = z.infer<typeof PermissionDtoSchema>;

export const RoleDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isSystem: z.boolean(),
  permissions: z.array(z.string()),
});

export type RoleDto = z.infer<typeof RoleDtoSchema>;

export const CreateRoleInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9_]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).nullable().optional(),
  permissions: z.array(z.string().trim().min(1)).max(100).default([]),
});

export type CreateRoleInput = z.infer<typeof CreateRoleInputSchema>;

export const UpdateRoleInputSchema = withAtLeastOneField({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).nullable().optional(),
});
export type UpdateRoleInput = z.infer<typeof UpdateRoleInputSchema>;

export const UpdateRolePermissionsInputSchema = z.object({
  permissions: z.array(z.string().trim().min(1)).max(100),
});

export const SimulateRbacInputSchema = z.object({
  userId: z.string().trim().min(1),
  permission: z.string().trim().min(1),
});
export type SimulateRbacInput = z.infer<typeof SimulateRbacInputSchema>;
