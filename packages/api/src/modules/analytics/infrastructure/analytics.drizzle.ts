import type { AnalyticsRange, Result } from "@strut/core";
import type { StrutDb, StrutTx } from "@strut/db";
import { approvalRequests, records, webhookDeliveries } from "@strut/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import type { DbError } from "../../../lib/domain-error";
import { tenantDbRead } from "../../../lib/tenant-write";
import type {
  AnalyticsOverview,
  AnalyticsRepository,
} from "../domain/analytics.port";
import { seriesBucketAgg } from "./analytics-series.drizzle";

const DAYS_MAP = { "7d": 7, "30d": 30, "90d": 90, all: 36500 } as const;

const deltaPct = (cur: number, old: number) =>
  old === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - old) / old) * 1000) / 10;

export class DrizzleAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly db: StrutDb) {}

  private async fetchSideMetrics(tx: StrutTx, workspaceId: string) {
    const aprWhere = and(
      eq(approvalRequests.status, "pending"),
      eq(approvalRequests.workspaceId, workspaceId),
    );
    const whWs = eq(webhookDeliveries.workspaceId, workspaceId);
    const sideMetrics = await tx.execute(sql`
    select
      (select count(*)::int from ${approvalRequests} where ${aprWhere}) as apr_count,
      (select count(*)::int from ${webhookDeliveries} where ${whWs}) as wh_total,
      (select count(*)::int from ${webhookDeliveries} where ${and(whWs, eq(webhookDeliveries.success, true))}) as wh_ok
  `);
    const sideRow = sideMetrics.rows[0] as
      | { apr_count: number; wh_total: number; wh_ok: number }
      | undefined;
    return {
      aprCount: Number(sideRow?.apr_count ?? 0),
      whTotal: Number(sideRow?.wh_total ?? 0),
      whOk: Number(sideRow?.wh_ok ?? 0),
    };
  }

  private async fetchPeriodAgg(
    tx: StrutTx,
    wsCond: ReturnType<typeof eq>,
    cutoffDate: Date,
    prevCutoffDate: Date,
  ) {
    const [periodAgg] = await tx
      .select({
        total: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate})::int`,
        prevTotal: sql<number>`count(*) filter (where ${records.createdAt} >= ${prevCutoffDate} and ${records.createdAt} < ${cutoffDate})::int`,
        active: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.status} = 'active')::int`,
        draft: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.status} = 'draft')::int`,
        archived: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.status} = 'archived')::int`,
        critical: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.priority} in ('critical', 'high'))::int`,
        amount: sql<number>`coalesce(sum(${records.amountCents}) filter (where ${records.createdAt} >= ${cutoffDate}), 0)::bigint`,
        prevAmount: sql<number>`coalesce(sum(${records.amountCents}) filter (where ${records.createdAt} >= ${prevCutoffDate} and ${records.createdAt} < ${cutoffDate}), 0)::bigint`,
        catOperations: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.category} = 'operations')::int`,
        catEngineering: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.category} = 'engineering')::int`,
        catFinance: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.category} = 'finance')::int`,
        catSecurity: sql<number>`count(*) filter (where ${records.createdAt} >= ${cutoffDate} and ${records.category} = 'security')::int`,
      })
      .from(records)
      .where(wsCond);
    return periodAgg;
  }

  private formatOverview(
    range: AnalyticsRange,
    workspaceId: string,
    pa: Awaited<ReturnType<DrizzleAnalyticsRepository["fetchPeriodAgg"]>>,
    side: { aprCount: number; whTotal: number; whOk: number },
    seriesBuckets: Awaited<ReturnType<typeof seriesBucketAgg>>,
  ): AnalyticsOverview {
    const totalRecords = pa?.total ?? 0;
    const totalAmountCents = Number(pa?.amount ?? 0);
    const isAll = range === "all";
    const seriesLabel = range === "7d" ? "D" : "W";
    return {
      range,
      workspaceId,
      kpis: {
        totalRecords,
        activeRecords: pa?.active ?? 0,
        criticalRecords: pa?.critical ?? 0,
        totalAmountCents,
        pendingApprovals: side.aprCount,
        webhookSuccessRate:
          side.whTotal === 0
            ? 100
            : Math.round((side.whOk / side.whTotal) * 100),
        recordsDeltaPct: isAll ? 0 : deltaPct(totalRecords, pa?.prevTotal ?? 0),
        amountDeltaPct: isAll
          ? 0
          : deltaPct(totalAmountCents, Number(pa?.prevAmount ?? 0)),
      },
      series: seriesBuckets.map((bucket, i) => ({
        label: `${seriesLabel}${i + 1}`,
        count: bucket.count,
        amountCents: bucket.amountCents,
      })),
      byStatus: (
        [
          ["active", pa?.active],
          ["draft", pa?.draft],
          ["archived", pa?.archived],
        ] as const
      ).map(([label, value]) => ({ label, value: value ?? 0 })),
      byCategory: (
        [
          ["operations", pa?.catOperations],
          ["engineering", pa?.catEngineering],
          ["finance", pa?.catFinance],
          ["security", pa?.catSecurity],
        ] as const
      ).map(([label, value]) => ({ label, value: value ?? 0 })),
    };
  }

  async getOverview(
    range: AnalyticsRange,
    workspaceId: string,
  ): Promise<Result<AnalyticsOverview, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const days = DAYS_MAP[range];
      const nowMs = Date.now();
      const cutoffDate = new Date(nowMs - days * 86_400_000);
      const prevCutoffDate = new Date(cutoffDate.getTime() - days * 86_400_000);

      const wsCond = eq(records.workspaceId, workspaceId);
      const curWhere = and(wsCond, gte(records.createdAt, cutoffDate));

      const periodAgg = await this.fetchPeriodAgg(
        tx,
        wsCond,
        cutoffDate,
        prevCutoffDate,
      );
      const { aprCount, whTotal, whOk } = await this.fetchSideMetrics(
        tx,
        workspaceId,
      );
      const bucketCount = range === "7d" ? 7 : range === "30d" ? 6 : 8;
      const minRow =
        range === "all"
          ? (
              await tx
                .select({ minAt: sql<Date | null>`min(${records.createdAt})` })
                .from(records)
                .where(wsCond)
            )[0]
          : undefined;
      const minTs = minRow?.minAt?.getTime() ?? cutoffDate.getTime();
      const seriesBuckets = await seriesBucketAgg(
        tx,
        curWhere,
        bucketCount,
        minTs,
        nowMs,
      );

      return this.formatOverview(
        range,
        workspaceId,
        periodAgg,
        { aprCount, whTotal, whOk },
        seriesBuckets,
      );
    });
  }
}
