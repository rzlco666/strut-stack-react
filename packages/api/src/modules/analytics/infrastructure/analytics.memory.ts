import { type AnalyticsRange, ok, type Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type {
  AnalyticsOverview,
  AnalyticsRepository,
} from "../domain/analytics.port";

const DAYS_MAP = { "7d": 7, "30d": 30, "90d": 90, all: 36500 } as const;

export class MemoryAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly store: MemoryStore) {}

  async getOverview(
    range: AnalyticsRange,
    workspaceId: string,
  ): Promise<Result<AnalyticsOverview, DbError>> {
    const days = DAYS_MAP[range];
    const nowMs = Date.now();
    const cutoff = nowMs - days * 86_400_000;
    const prevCutoff = cutoff - days * 86_400_000;

    const inWs = this.store.records.filter(
      (r) => r.workspaceId === workspaceId,
    );
    const scoped = inWs.filter((r) => Date.parse(r.createdAt) >= cutoff);
    const prev = inWs.filter((r) => {
      const ts = Date.parse(r.createdAt);
      return ts >= prevCutoff && ts < cutoff;
    });

    const totalAmountCents = scoped.reduce((sum, r) => sum + r.amountCents, 0);
    const prevAmount = prev.reduce((sum, r) => sum + r.amountCents, 0);
    const pct = (cur: number, old: number) =>
      old === 0
        ? cur > 0
          ? 100
          : 0
        : Math.round(((cur - old) / old) * 1000) / 10;

    const deliveries = this.store.webhookDeliveries.filter(
      (d) => d.workspaceId === workspaceId && Date.parse(d.createdAt) >= cutoff,
    );
    const webhookSuccessRate =
      deliveries.length === 0
        ? 100
        : Math.round(
            (deliveries.filter((d) => d.success).length / deliveries.length) *
              100,
          );

    const bucketCount = range === "7d" ? 7 : range === "30d" ? 6 : 8;
    const minTs =
      range === "all" && scoped.length > 0
        ? Math.min(...scoped.map((r) => Date.parse(r.createdAt)))
        : cutoff;
    const spanMs = Math.max(1, nowMs - minTs);

    return ok({
      range,
      workspaceId,
      kpis: {
        totalRecords: scoped.length,
        activeRecords: scoped.filter((r) => r.status === "active").length,
        criticalRecords: scoped.filter(
          (r) => r.priority === "critical" || r.priority === "high",
        ).length,
        totalAmountCents,
        pendingApprovals: this.store.approvals.filter(
          (a) => a.status === "pending" && a.workspaceId === workspaceId,
        ).length,
        webhookSuccessRate,
        recordsDeltaPct: range === "all" ? 0 : pct(scoped.length, prev.length),
        amountDeltaPct: range === "all" ? 0 : pct(totalAmountCents, prevAmount),
      },
      series: Array.from({ length: bucketCount }, (_, i) => {
        const start = minTs + (i / bucketCount) * spanMs;
        const end = minTs + ((i + 1) / bucketCount) * spanMs;
        const slice = scoped.filter((r) => {
          const ts = Date.parse(r.createdAt);
          return i === bucketCount - 1
            ? ts >= start && ts <= end + 1
            : ts >= start && ts < end;
        });
        return {
          label: range === "7d" ? `D${i + 1}` : `W${i + 1}`,
          count: slice.length,
          amountCents: slice.reduce((s, r) => s + r.amountCents, 0),
        };
      }),
      byStatus: ["active", "draft", "archived"].map((s) => ({
        label: s,
        value: scoped.filter((r) => r.status === s).length,
      })),
      byCategory: ["operations", "engineering", "finance", "security"].map(
        (cat) => ({
          label: cat,
          value: scoped.filter((r) => r.category === cat).length,
        }),
      ),
    });
  }
}
