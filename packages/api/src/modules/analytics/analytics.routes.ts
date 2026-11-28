import { AnalyticsRangeSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../lib/auth-middleware";
import type { MemoryStore } from "../../shared/memory-store";

export function createAnalyticsRoutes(store: MemoryStore) {
  const app = new Hono<AuthEnv>();

  app.get("/overview", requirePermission("records:read"), (c) => {
    const parsedRange = AnalyticsRangeSchema.safeParse(
      c.req.query("range") ?? "30d",
    );
    const range = parsedRange.success ? parsedRange.data : "30d";
    const workspaceId = c.req.query("workspaceId") ?? "all";

    const daysMap = { "7d": 7, "30d": 30, "90d": 90, all: 36500 } as const;
    const cutoff = Date.now() - daysMap[range] * 86_400_000;

    const scoped = store.records.filter((r) => {
      const wsMatch =
        workspaceId === "all" ||
        (r as { workspaceId?: string }).workspaceId === workspaceId ||
        (!("workspaceId" in r) && workspaceId === "ws_core");
      const timeMatch = new Date(r.createdAt).getTime() >= cutoff;
      return wsMatch && timeMatch;
    });

    const activeRecords = scoped.filter((r) => r.status === "active").length;
    const criticalRecords = scoped.filter(
      (r) => r.priority === "critical" || r.priority === "high",
    ).length;
    const totalAmountCents = scoped.reduce((sum, r) => sum + r.amountCents, 0);

    const pendingApprovals = store.approvals.filter(
      (a) =>
        a.status === "pending" &&
        (workspaceId === "all" || a.workspaceId === workspaceId),
    ).length;

    const deliveries = store.webhookDeliveries;
    const webhookSuccessRate =
      deliveries.length === 0
        ? 100
        : Math.round(
            (deliveries.filter((d) => d.success).length / deliveries.length) *
              100,
          );

    const statusCounts = ["active", "draft", "archived"].map((s) => ({
      label: s,
      value: scoped.filter((r) => r.status === s).length,
    }));

    const categoryCounts = [
      "operations",
      "engineering",
      "finance",
      "security",
    ].map((cat) => ({
      label: cat,
      value: scoped.filter((r) => r.category === cat).length,
    }));

    const bucketCount = range === "7d" ? 7 : range === "30d" ? 6 : 8;
    const nowMs = Date.now();
    const minTs =
      range === "all" && scoped.length > 0
        ? Math.min(...scoped.map((r) => new Date(r.createdAt).getTime()))
        : cutoff;
    const spanMs = Math.max(1, nowMs - minTs);
    const series = Array.from({ length: bucketCount }, (_, i) => {
      const start = minTs + (i / bucketCount) * spanMs;
      const end = minTs + ((i + 1) / bucketCount) * spanMs;
      const slice = scoped.filter((r) => {
        const ts = new Date(r.createdAt).getTime();
        return i === bucketCount - 1
          ? ts >= start && ts <= end + 1
          : ts >= start && ts < end;
      });
      return {
        label: range === "7d" ? `D${i + 1}` : `W${i + 1}`,
        count: slice.length,
        amountCents: slice.reduce((s, r) => s + r.amountCents, 0),
      };
    });

    return c.json({
      range,
      workspaceId,
      kpis: {
        totalRecords: scoped.length,
        activeRecords,
        criticalRecords,
        totalAmountCents,
        pendingApprovals,
        webhookSuccessRate,
        recordsDeltaPct: range === "7d" ? 12.4 : range === "30d" ? 8.2 : 4.8,
        amountDeltaPct: range === "7d" ? 9.1 : range === "30d" ? 6.5 : 3.4,
      },
      series,
      byStatus: statusCounts,
      byCategory: categoryCounts,
    });
  });

  return app;
}
