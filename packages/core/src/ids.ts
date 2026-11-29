import { z } from "zod";

export const UserIdSchema = z.string().min(1).brand<"UserId">();
export type UserId = z.infer<typeof UserIdSchema>;

export const RoleIdSchema = z.string().min(1).brand<"RoleId">();
export type RoleId = z.infer<typeof RoleIdSchema>;

export const GroupIdSchema = z.string().min(1).brand<"GroupId">();
export type GroupId = z.infer<typeof GroupIdSchema>;

export const WorkspaceIdSchema = z.string().min(1).brand<"WorkspaceId">();
export type WorkspaceId = z.infer<typeof WorkspaceIdSchema>;

export const RecordIdSchema = z.string().min(1).brand<"RecordId">();
export type RecordId = z.infer<typeof RecordIdSchema>;

export const CommentIdSchema = z.string().min(1).brand<"CommentId">();
export type CommentId = z.infer<typeof CommentIdSchema>;

export const SavedViewIdSchema = z.string().min(1).brand<"SavedViewId">();
export type SavedViewId = z.infer<typeof SavedViewIdSchema>;

export const AuditLogIdSchema = z.string().min(1).brand<"AuditLogId">();
export type AuditLogId = z.infer<typeof AuditLogIdSchema>;

export const NotificationIdSchema = z.string().min(1).brand<"NotificationId">();
export type NotificationId = z.infer<typeof NotificationIdSchema>;

export const ApprovalIdSchema = z.string().min(1).brand<"ApprovalId">();
export type ApprovalId = z.infer<typeof ApprovalIdSchema>;

export const WebhookIdSchema = z.string().min(1).brand<"WebhookId">();
export type WebhookId = z.infer<typeof WebhookIdSchema>;

export const WebhookDeliveryIdSchema = z
  .string()
  .min(1)
  .brand<"WebhookDeliveryId">();
export type WebhookDeliveryId = z.infer<typeof WebhookDeliveryIdSchema>;

export const SessionIdSchema = z.string().min(1).brand<"SessionId">();
export type SessionId = z.infer<typeof SessionIdSchema>;

export const AccountIdSchema = z.string().min(1).brand<"AccountId">();
export type AccountId = z.infer<typeof AccountIdSchema>;

export const VerificationIdSchema = z.string().min(1).brand<"VerificationId">();
export type VerificationId = z.infer<typeof VerificationIdSchema>;

export const PermissionCodeSchema = z.string().min(1).brand<"PermissionCode">();
export type PermissionCode = z.infer<typeof PermissionCodeSchema>;

export const RoleSlugSchema = z.string().min(1).brand<"RoleSlug">();
export type RoleSlug = z.infer<typeof RoleSlugSchema>;

export const WorkspaceSlugSchema = z.string().min(1).brand<"WorkspaceSlug">();
export type WorkspaceSlug = z.infer<typeof WorkspaceSlugSchema>;

export const RecordCodeSchema = z.string().min(1).brand<"RecordCode">();
export type RecordCode = z.infer<typeof RecordCodeSchema>;
