import { z } from "zod";
import { scopedIdSchema } from "./query-coercion";

export const ApprovalStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "changes_requested",
]);

export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ApprovalPrioritySchema = z.enum([
  "low",
  "medium",
  "high",
  "critical",
]);

export const ApprovalItemSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  code: z.string(),
  title: z.string(),
  type: z.string(),
  status: ApprovalStatusSchema,
  priority: ApprovalPrioritySchema,
  requesterId: z.string(),
  requesterName: z.string(),
  assigneeRoleId: z.string(),
  targetResource: z.string(),
  targetId: z.string(),
  payloadBefore: z.record(z.string(), z.unknown()).nullable(),
  payloadAfter: z.record(z.string(), z.unknown()).nullable(),
  decisionNote: z.string().nullable(),
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
  slaDueAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CreateApprovalSchema = z.object({
  title: z.string().trim().min(3).max(140),
  type: z.string().trim().min(2).max(60).default("record.release"),
  priority: ApprovalPrioritySchema.default("medium"),
  assigneeRoleId: scopedIdSchema.optional(),
  targetResource: z.string().trim().min(2).max(60).default("records"),
  targetId: z.string().trim().min(1).max(80),
  payloadBefore: z.record(z.string(), z.unknown()).optional(),
  payloadAfter: z.record(z.string(), z.unknown()).optional(),
  slaHours: z.number().int().min(1).max(720).default(24),
});

export const DecideApprovalSchema = z.object({
  decision: z.enum(["approved", "rejected", "changes_requested"]),
  decisionNote: z.string().trim().max(500).optional(),
});

export const ApprovalsListQuerySchema = z.object({
  status: ApprovalStatusSchema.optional(),
});

export type ApprovalsListQuery = z.infer<typeof ApprovalsListQuerySchema>;

export type ApprovalItem = z.infer<typeof ApprovalItemSchema>;
export type CreateApprovalInput = z.infer<typeof CreateApprovalSchema>;
export type DecideApprovalInput = z.infer<typeof DecideApprovalSchema>;
