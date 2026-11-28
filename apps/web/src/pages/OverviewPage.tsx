import type { AnalyticsRange, StrutRecord } from "@strut/core";
import {
  AreaSparkChart,
  CapsuleBarChart,
  Card,
  CardContent,
  DonutChart,
  InspectorSection,
  KpiCard,
  PageHeader,
  PropertyList,
  SegmentedControl,
  SplitWorkspace,
  StatusPill,
} from "@strut/ui-web";
import { useState } from "react";
import { strutHooks } from "../lib/api-client";
import { useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

export function OverviewPage() {
  const { t, formatCurrencyUSD, formatDate } = useT();
  const { activeWorkspaceId } = usePreferences();
  const canReadRecords = useHasPermission("records:read");

  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [selected, setSelected] = useState<StrutRecord | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const analyticsQuery = strutHooks.useOverviewAnalytics(
    { range, workspaceId: activeWorkspaceId },
    { enabled: canReadRecords },
  );
  const recordsQuery = strutHooks.useRecords(
    { page: 1, pageSize: 10, workspaceId: activeWorkspaceId },
    { enabled: canReadRecords },
  );

  const data = analyticsQuery.data;
  const kpis = data?.kpis;
  const recent = recordsQuery.data?.items.slice(0, 6) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.overview")}
        description="Operations and governance telemetry across active workspaces."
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

      <SplitWorkspace
        inspectorOpen={inspectorOpen && Boolean(selected)}
        onInspectorOpenChange={setInspectorOpen}
        inspectorTitle={selected?.code ?? t("nav.overview")}
        inspectorDescription={selected?.title}
        inspector={
          selected ? (
            <div className="space-y-5">
              <div className="flex items-center gap-2">
                <StatusPill status={selected.status} />
                <StatusPill status={selected.priority} />
              </div>
              <InspectorSection title="Record details">
                <PropertyList
                  items={[
                    { label: "Category", value: selected.category },
                    { label: "Department", value: selected.department },
                    {
                      label: "Amount",
                      value: formatCurrencyUSD(selected.amountCents),
                      mono: true,
                    },
                    { label: "Owner", value: selected.ownerName },
                    {
                      label: "Created",
                      value: formatDate(selected.createdAt),
                    },
                  ]}
                />
              </InspectorSection>
            </div>
          ) : null
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title={t("overview.totalRecords")}
            value={String(kpis?.totalRecords ?? 0)}
            trend={
              kpis
                ? {
                    value: `${kpis.recordsDeltaPct >= 0 ? "+" : ""}${kpis.recordsDeltaPct}%`,
                    direction: kpis.recordsDeltaPct >= 0 ? "up" : "down",
                  }
                : undefined
            }
            sparkline={(data?.series ?? []).map((s) => s.count)}
          />
          <KpiCard
            title="Portfolio value"
            value={formatCurrencyUSD(kpis?.totalAmountCents ?? 0)}
            trend={
              kpis
                ? {
                    value: `${kpis.amountDeltaPct >= 0 ? "+" : ""}${kpis.amountDeltaPct}%`,
                    direction: kpis.amountDeltaPct >= 0 ? "up" : "down",
                  }
                : undefined
            }
          />
          <KpiCard
            title={t("nav.approvals")}
            value={String(kpis?.pendingApprovals ?? 0)}
            tone={(kpis?.pendingApprovals ?? 0) > 0 ? "warning" : "success"}
          />
          <KpiCard
            title={t("nav.webhooks")}
            value={`${kpis?.webhookSuccessRate ?? 100}%`}
            tone={
              (kpis?.webhookSuccessRate ?? 100) >= 90 ? "success" : "warning"
            }
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-text-primary">
                  Velocity ({range})
                </h2>
                <span className="text-xs text-text-muted tabular-nums">
                  {kpis?.activeRecords ?? 0} active
                </span>
              </div>
              <AreaSparkChart
                data={(data?.series ?? []).map((s) => ({
                  label: s.label,
                  value: s.count,
                }))}
                height={140}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="text-[14px] font-semibold text-text-primary">
                Status mix
              </h2>
              <DonutChart data={data?.byStatus ?? []} />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="text-[14px] font-semibold text-text-primary">
                By category
              </h2>
              <CapsuleBarChart data={data?.byCategory ?? []} height={140} />
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 overflow-hidden">
            <CardContent className="p-0">
              <div className="border-b border-border-hairline px-5 py-3.5">
                <h2 className="text-[14px] font-semibold text-text-primary">
                  Recent operations
                </h2>
              </div>
              <div className="divide-y divide-border-hairline">
                {recent.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      setSelected(rec);
                      setInspectorOpen(true);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-secondary/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-text-primary">
                        {rec.title}
                      </p>
                      <p className="text-xs text-text-muted">
                        {rec.code} · {rec.ownerName}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs text-text-secondary tabular-nums">
                        {formatCurrencyUSD(rec.amountCents)}
                      </span>
                      <StatusPill status={rec.status} />
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </SplitWorkspace>
    </div>
  );
}
