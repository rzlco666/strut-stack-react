import type { AnalyticsRange, Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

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
  ): Promise<Result<AnalyticsOverview, DbError>>;
}
