import { z } from "zod";
import { partialWithAtLeastOneField } from "./query-coercion";

export const WorkspacePlanSchema = z.enum(["starter", "growth", "enterprise"]);
export const WorkspaceStatusSchema = z.enum(["active", "suspended"]);

export const WorkspaceMembershipSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  plan: WorkspacePlanSchema,
  status: WorkspaceStatusSchema,
  region: z.string(),
  roleNames: z.array(z.string()),
});

export const SwitchWorkspaceInputSchema = z.object({
  workspaceId: z.string().trim().min(1),
});

export const WorkspaceItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  plan: WorkspacePlanSchema,
  domain: z.string(),
  domainVerified: z.boolean(),
  region: z.string(),
  seatLimit: z.number().int(),
  recordLimit: z.number().int(),
  webhookLimit: z.number().int(),
  status: WorkspaceStatusSchema,
  usedSeats: z.number().int().default(0),
  usedRecords: z.number().int().default(0),
  usedWebhooks: z.number().int().default(0),
  usedApiKeys: z.number().int().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const WorkspaceMutableFieldsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .regex(/^[a-z0-9-]+$/),
  plan: WorkspacePlanSchema,
  domain: z.string().trim().min(3).max(120),
  region: z.string().trim().min(2).max(40),
  seatLimit: z.number().int().min(1).max(10000),
  recordLimit: z.number().int().min(10).max(1000000),
  webhookLimit: z.number().int().min(1).max(500),
  status: WorkspaceStatusSchema.optional(),
});

export const CreateWorkspaceSchema = WorkspaceMutableFieldsSchema.extend({
  plan: WorkspacePlanSchema.default("enterprise"),
  region: z.string().trim().min(2).max(40).default("us-east-1"),
  seatLimit: z.number().int().min(1).max(10000).default(50),
  recordLimit: z.number().int().min(10).max(1000000).default(5000),
  webhookLimit: z.number().int().min(1).max(500).default(20),
});

export const UpdateWorkspaceSchema = partialWithAtLeastOneField(
  WorkspaceMutableFieldsSchema,
);

export type WorkspaceItem = z.infer<typeof WorkspaceItemSchema>;
export type WorkspaceMembershipSummary = z.infer<
  typeof WorkspaceMembershipSummarySchema
>;
export type SwitchWorkspaceInput = z.infer<typeof SwitchWorkspaceInputSchema>;
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceSchema>;
