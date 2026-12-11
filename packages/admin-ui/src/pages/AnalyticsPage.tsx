import type { AnalyticsRange } from "@strut/core";
import { SegmentedControl } from "@strut/ui-web";
import { KpiCard, PageHeader } from "@strut/ui-web/showcase";
import { useState } from "react";
import { queryPageGate, useAdminPageShell } from "../runtime";

export function AnalyticsPage() {
  const { hooks, useHasPermission, resolveErrorMessage, t, formatCurrencyUSD } =
    useAdminPageShell();
  const canRead = useHasPermission("analytics:read");
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const query = hooks.useOverviewAnalytics({ range }, { enabled: canRead });
  const blocked = queryPageGate(canRead, query, t, resolveErrorMessage);
  if (blocked) return blocked;

  const kpis = query.data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.analytics")}
        description={t("overview.subtitle")}
        actions={
          <SegmentedControl<AnalyticsRange>
            value={range}
            onChange={setRange}
            options={[
              { value: "7d", label: "7d" },
              { value: "30d", label: "30d" },
              { value: "90d", label: "90d" },
              { value: "all", label: t("common.all") },
            ]}
          />
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={t("overview.totalRecords")}
          value={String(kpis?.totalRecords ?? 0)}
        />
        <KpiCard
          title={t("overview.activeRecords")}
          value={String(kpis?.activeRecords ?? 0)}
        />
        <KpiCard
          title={t("overview.portfolioValue")}
          value={formatCurrencyUSD(kpis?.totalAmountCents ?? 0)}
        />
        <KpiCard
          title={t("nav.approvals")}
          value={String(kpis?.pendingApprovals ?? "—")}
        />
      </div>
    </div>
  );
}
