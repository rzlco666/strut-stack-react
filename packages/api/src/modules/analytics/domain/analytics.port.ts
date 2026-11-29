import type { AnalyticsRange } from "@strut/core";

export interface AnalyticsOverview {
  range: AnalyticsRange;
  workspaceId: string;
  kpis: {
    totalRecords: number;
    activeRecords: number;
    criticalRecords: number;
    totalAmountCents: number;
    pendingApprovals: number;
    webhookSuccessRate: number;
    recordsDeltaPct: number;
    amountDeltaPct: number;
  };
  series: { label: string; count: number; amountCents: number }[];
  byStatus: { label: string; value: number }[];
  byCategory: { label: string; value: number }[];
}

export interface AnalyticsRepository {
  getOverview(
    range: AnalyticsRange,
    workspaceId: string,
  ): Promise<AnalyticsOverview>;
}
