import { z } from "zod";

export const GroupDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  memberIds: z.array(z.string()),
  roleIds: z.array(z.string()),
  createdAt: z.string(),
});

export type GroupDto = z.infer<typeof GroupDtoSchema>;

export const CreateGroupInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).nullable().optional(),
});

export type CreateGroupInput = z.infer<typeof CreateGroupInputSchema>;

export const UpdateGroupInputSchema = CreateGroupInputSchema.partial();
export type UpdateGroupInput = z.infer<typeof UpdateGroupInputSchema>;

export const SetGroupMembersInputSchema = z.object({
  userIds: z.array(z.string()).max(200),
});

export const SetGroupRolesInputSchema = z.object({
  roleIds: z.array(z.string()).max(50),
});
