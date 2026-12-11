import { z } from "zod";

export const AnalyticsRangeSchema = z.enum(["7d", "30d", "90d", "all"]);

export const AnalyticsOverviewQuerySchema = z.object({
  range: AnalyticsRangeSchema.default("30d"),
});

export const OverviewAnalyticsSchema = z.object({
  range: AnalyticsRangeSchema,
  workspaceId: z.string(),
  kpis: z.object({
    totalRecords: z.number().int(),
    activeRecords: z.number().int(),
    criticalRecords: z.number().int(),
    totalAmountCents: z.number().int(),
    pendingApprovals: z.number().int().nullable(),
    webhookSuccessRate: z.number().nullable(),
    recordsDeltaPct: z.number(),
    amountDeltaPct: z.number(),
  }),
  series: z.array(
    z.object({
      label: z.string(),
      count: z.number().int(),
      amountCents: z.number().int(),
    }),
  ),
  byStatus: z.array(z.object({ label: z.string(), value: z.number().int() })),
  byCategory: z.array(z.object({ label: z.string(), value: z.number().int() })),
});

export type AnalyticsRange = z.infer<typeof AnalyticsRangeSchema>;
export type OverviewAnalytics = z.infer<typeof OverviewAnalyticsSchema>;
