import { AnalyticsRangeSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import type { AnalyticsService } from "../application/analytics.service";

export function createAnalyticsRoutes(service: AnalyticsService) {
  return new Hono<AuthEnv>().get(
    "/overview",
    requirePermission("records:read"),
    async (c) => {
      const parsedRange = AnalyticsRangeSchema.safeParse(
        c.req.query("range") ?? "30d",
      );
      const range = parsedRange.success ? parsedRange.data : "30d";
      const workspaceId = c.req.query("workspaceId") ?? "all";
      return respondResult(c, await service.getOverview(range, workspaceId));
    },
  );
}
