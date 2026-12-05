import type { AnalyticsRange } from "@strut/core";
import type { AnalyticsRepository } from "../domain/analytics.port";

export interface AnalyticsVisibility {
  canReadApprovals: boolean;
  canReadWebhooks: boolean;
}

export class AnalyticsService {
  constructor(private readonly repo: AnalyticsRepository) {}

  async getOverview(
    range: AnalyticsRange,
    workspaceId: string,
    visibility: AnalyticsVisibility = {
      canReadApprovals: true,
      canReadWebhooks: true,
    },
  ) {
    const res = await this.repo.getOverview(range, workspaceId);
    if (!res.ok) return res;
    return {
      ...res,
      data: {
        ...res.data,
        kpis: {
          ...res.data.kpis,
          pendingApprovals: visibility.canReadApprovals
            ? res.data.kpis.pendingApprovals
            : null,
          webhookSuccessRate: visibility.canReadWebhooks
            ? res.data.kpis.webhookSuccessRate
            : null,
        },
      },
    };
  }
}
