import type { AnalyticsRange } from "@strut/core";
import type { AnalyticsRepository } from "../domain/analytics.port";

export class AnalyticsService {
  constructor(private readonly repo: AnalyticsRepository) {}

  getOverview(range: AnalyticsRange, workspaceId: string) {
    return this.repo.getOverview(range, workspaceId);
  }
}
