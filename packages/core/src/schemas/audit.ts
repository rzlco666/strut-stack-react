import { z } from "zod";
import {
  listPageQuery,
  listPageSizeQuery,
  optionalIsoDateQuery,
  optionalSearchQuery,
  optionalTrimmedQuery,
  refineIsoDateRange,
} from "./query-coercion";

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

export const AuditQuerySchema = z
  .object({
    resource: optionalTrimmedQuery,
    action: optionalTrimmedQuery,
    severity: AuditSeveritySchema.optional(),
    actorId: optionalTrimmedQuery,
    targetId: optionalTrimmedQuery,
    search: optionalSearchQuery,
    dateFrom: optionalIsoDateQuery,
    dateTo: optionalIsoDateQuery,
    page: listPageQuery,
    pageSize: listPageSizeQuery(20, 50),
  })
  .superRefine(refineIsoDateRange);

export type AuditQuery = z.infer<typeof AuditQuerySchema>;
