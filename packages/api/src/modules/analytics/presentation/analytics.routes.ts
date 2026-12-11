import { AnalyticsOverviewQuerySchema, hasPermission } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { actor, respondResult, validate } from "../../../lib/respond";
import type { AnalyticsService } from "../application/analytics.service";

export function createAnalyticsRoutes(service: AnalyticsService) {
  return new Hono<AuthEnv>().get(
    "/overview",
    requirePermission("records:read"),
    validate("query", AnalyticsOverviewQuerySchema),
    async (c) => {
      const u = actor(c);
      const { range } = c.req.valid("query");
      return respondResult(
        c,
        await service.getOverview(range, u.activeWorkspaceId, {
          canReadApprovals: hasPermission(u.permissions, "approvals:read"),
          canReadWebhooks: hasPermission(u.permissions, "webhooks:read"),
        }),
      );
    },
  );
}
