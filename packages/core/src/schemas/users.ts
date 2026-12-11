import { z } from "zod";
import {
  listPageQuery,
  listPageSizeQuery,
  optionalSearchQuery,
  scopedIdSchema,
  withAtLeastOneField,
} from "./query-coercion";

export const UserStatusSchema = z.enum(["active", "suspended"]);
export type UserStatus = z.infer<typeof UserStatusSchema>;

export const UserSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  status: UserStatusSchema,
  isPlatformAdmin: z.boolean().optional(),
  department: z.string().nullable().optional(),
  jobTitle: z.string().nullable().optional(),
  roles: z.array(
    z.object({ id: z.string(), slug: z.string(), name: z.string() }),
  ),
  groups: z.array(z.object({ id: z.string(), name: z.string() })),
  createdAt: z.string(),
});

export type UserSummary = z.infer<typeof UserSummarySchema>;

export const UsersQuerySchema = z.object({
  search: optionalSearchQuery,
  status: UserStatusSchema.optional(),
  page: listPageQuery,
  pageSize: listPageSizeQuery(20, 50),
});

export type UsersQuery = z.infer<typeof UsersQuerySchema>;

export const CreateUserInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  password: z.string().min(8).max(128),
  department: z.string().trim().max(80).nullable().optional(),
  jobTitle: z.string().trim().max(80).nullable().optional(),
  roleIds: z.array(scopedIdSchema).max(50).default([]),
  groupIds: z.array(scopedIdSchema).max(50).default([]),
});

export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;

export const UpdateUserInputSchema = withAtLeastOneField({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.email().optional(),
  department: z.string().trim().max(80).nullable().optional(),
  jobTitle: z.string().trim().max(80).nullable().optional(),
});

export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;

export const BulkUserStatusInputSchema = z.object({
  ids: z.array(scopedIdSchema).min(1).max(50),
  status: UserStatusSchema,
});
export type BulkUserStatusInput = z.infer<typeof BulkUserStatusInputSchema>;

export const UpdateUserStatusInputSchema = z.object({
  status: UserStatusSchema,
});

export const AssignUserRolesInputSchema = z.object({
  roleIds: z.array(scopedIdSchema).max(50),
});

export const AssignUserGroupsInputSchema = z.object({
  groupIds: z.array(scopedIdSchema).max(50),
});

export const ResetUserPasswordInputSchema = z.object({
  newPassword: z.string().min(8).max(128),
});
