import { z } from "zod";

export const AUDIT_SEVERITIES = ["info", "warning", "critical"] as const;
export const AuditSeveritySchema = z.enum(AUDIT_SEVERITIES);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  resource: z.string(),
  targetId: z.string().nullable(),
  severity: AuditSeveritySchema.default("info"),
  ipAddress: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string(),
});

export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const AuditQuerySchema = z.object({
  resource: z.string().trim().optional().catch(undefined),
  action: z.string().trim().optional().catch(undefined),
  severity: AuditSeveritySchema.optional().catch(undefined),
  actorId: z.string().trim().optional().catch(undefined),
  targetId: z.string().trim().optional().catch(undefined),
  search: z.string().trim().max(120).optional().catch(undefined),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).catch(20).default(20),
});

export type AuditQuery = z.infer<typeof AuditQuerySchema>;
