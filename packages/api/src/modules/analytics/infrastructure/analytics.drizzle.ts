import type { AnalyticsRange, Result } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { approvalRequests, records, webhookDeliveries } from "@strut/db/schema";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type {
  AnalyticsOverview,
  AnalyticsRepository,
} from "../domain/analytics.port";

const DAYS_MAP = { "7d": 7, "30d": 30, "90d": 90, all: 36500 } as const;

export class DrizzleAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly db: StrutDb) {}

  async getOverview(
    range: AnalyticsRange,
    workspaceId: string,
  ): Promise<Result<AnalyticsOverview, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const days = DAYS_MAP[range];
        const nowMs = Date.now();
        const cutoffDate = new Date(nowMs - days * 86_400_000);
        const prevCutoffDate = new Date(
          cutoffDate.getTime() - days * 86_400_000,
        );

        const wsCond = eq(records.workspaceId, workspaceId);
        const curWhere = and(wsCond, gte(records.createdAt, cutoffDate));
        const prevWhere = and(
          wsCond,
          gte(records.createdAt, prevCutoffDate),
          lt(records.createdAt, cutoffDate),
        );

        const aprWhere = and(
          eq(approvalRequests.status, "pending"),
          eq(approvalRequests.workspaceId, workspaceId),
        );

        const [curAgg] = await tx
          .select({
            total: sql<number>`count(*)::int`,
            active: sql<number>`count(*) filter (where ${records.status} = 'active')::int`,
            critical: sql<number>`count(*) filter (where ${records.priority} in ('critical', 'high'))::int`,
            amount: sql<number>`coalesce(sum(${records.amountCents}), 0)::int`,
          })
          .from(records)
          .where(curWhere);
        const [prevAgg] = await tx
          .select({
            total: sql<number>`count(*)::int`,
            amount: sql<number>`coalesce(sum(${records.amountCents}), 0)::int`,
          })
          .from(records)
          .where(prevWhere);
        const [aprAgg] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(approvalRequests)
          .where(aprWhere);
        const [whAgg] = await tx
          .select({
            total: sql<number>`count(*)::int`,
            ok: sql<number>`count(*) filter (where ${webhookDeliveries.success} = true)::int`,
          })
          .from(webhookDeliveries)
          .where(eq(webhookDeliveries.workspaceId, workspaceId));
        const statusRows = await tx
          .select({
            label: records.status,
            value: sql<number>`count(*)::int`,
          })
          .from(records)
          .where(curWhere)
          .groupBy(records.status);
        const categoryRows = await tx
          .select({
            label: records.category,
            value: sql<number>`count(*)::int`,
          })
          .from(records)
          .where(curWhere)
          .groupBy(records.category);
        const tsRows = await tx
          .select({
            createdAt: records.createdAt,
            amountCents: records.amountCents,
          })
          .from(records)
          .where(curWhere);

        const totalRecords = curAgg?.total ?? 0;
        const totalAmountCents = curAgg?.amount ?? 0;
        const pct = (cur: number, old: number) =>
          old === 0
            ? cur > 0
              ? 100
              : 0
            : Math.round(((cur - old) / old) * 1000) / 10;

        const bucketCount = range === "7d" ? 7 : range === "30d" ? 6 : 8;
        const minTs =
          range === "all" && tsRows.length > 0
            ? Math.min(...tsRows.map((r) => r.createdAt.getTime()))
            : cutoffDate.getTime();
        const spanMs = Math.max(1, nowMs - minTs);

        const statusMap = new Map(statusRows.map((r) => [r.label, r.value]));
        const catMap = new Map(categoryRows.map((r) => [r.label, r.value]));
        const whTotal = whAgg?.total ?? 0;

        return {
          range,
          workspaceId,
          kpis: {
            totalRecords,
            activeRecords: curAgg?.active ?? 0,
            criticalRecords: curAgg?.critical ?? 0,
            totalAmountCents,
            pendingApprovals: aprAgg?.count ?? 0,
            webhookSuccessRate:
              whTotal === 0
                ? 100
                : Math.round(((whAgg?.ok ?? 0) / whTotal) * 100),
            recordsDeltaPct:
              range === "all" ? 0 : pct(totalRecords, prevAgg?.total ?? 0),
            amountDeltaPct:
              range === "all" ? 0 : pct(totalAmountCents, prevAgg?.amount ?? 0),
          },
          series: Array.from({ length: bucketCount }, (_, i) => {
            const start = minTs + (i / bucketCount) * spanMs;
            const end = minTs + ((i + 1) / bucketCount) * spanMs;
            const slice = tsRows.filter((r) => {
              const ts = r.createdAt.getTime();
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
          byStatus: (["active", "draft", "archived"] as const).map((s) => ({
            label: s,
            value: statusMap.get(s) ?? 0,
          })),
          byCategory: (
            ["operations", "engineering", "finance", "security"] as const
          ).map((c) => ({ label: c, value: catMap.get(c) ?? 0 })),
        };
      }),
    );
  }
}
