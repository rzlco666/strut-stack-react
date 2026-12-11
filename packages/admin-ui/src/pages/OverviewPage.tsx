import {
  ChartColumn,
  ChartLine,
  CircleCheck,
  Database,
  FileText,
  PlugConnection,
} from "@gravity-ui/icons";
import type { AnalyticsRange, StrutRecord } from "@strut/core";
import { Card, CardContent, SegmentedControl, StatusPill } from "@strut/ui-web";
import {
  AreaSparkChart,
  HorizontalBarList,
  InspectorSection,
  KpiCard,
  PageHeader,
  PropertyList,
  SplitWorkspace,
} from "@strut/ui-web/showcase";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAdminPageShell } from "../runtime";

function OverviewInspector({
  selected,
}: {
  selected: {
    status: string;
    priority: string;
    category: string;
    department: string;
    amountCents: number;
    ownerName: string;
    createdAt: string;
  };
}) {
  const { t, formatCurrencyUSD, formatDate } = useAdminPageShell();
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <StatusPill status={selected.status} />
        <StatusPill status={selected.priority} />
      </div>
      <InspectorSection title="Record details">
        <PropertyList
          items={[
            { label: t("records.colCategory"), value: selected.category },
            { label: "Department", value: selected.department },
            {
              label: t("records.colAmount"),
              value: formatCurrencyUSD(selected.amountCents),
            },
            { label: t("records.colOwner"), value: selected.ownerName },
            {
              label: t("records.colCreated"),
              value: formatDate(selected.createdAt),
            },
          ]}
        />
      </InspectorSection>
    </div>
  );
}

function OverviewKpis({
  kpis,
  series,
}: {
  kpis:
    | {
        totalRecords: number;
        activeRecords: number;
        criticalRecords: number;
        recordsDeltaPct: number;
        totalAmountCents: number;
        pendingApprovals: number | null;
        webhookSuccessRate?: number | null;
      }
    | null
    | undefined;
  series: Array<{ count: number }>;
}) {
  const { t, formatCurrencyUSD } = useAdminPageShell();
  const k = kpis ?? {
    totalRecords: 0,
    activeRecords: 0,
    criticalRecords: 0,
    recordsDeltaPct: 0,
    totalAmountCents: 0,
    pendingApprovals: 0,
    webhookSuccessRate: null,
  };
  const pending = k.pendingApprovals ?? 0;
  const rate = k.webhookSuccessRate;
  const hasRate = rate !== null && rate !== undefined;
  return (
    <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
      <KpiCard
        icon={<Database className="h-4 w-4" />}
        tone="accent"
        title={t("overview.totalRecords")}
        value={String(k.totalRecords)}
        detail={`${k.activeRecords} ${t("overview.activeCount")} · ${k.criticalRecords} ${t("overview.highPriority")}`}
        sparkline={series.map((s) => s.count)}
        {...(kpis
          ? {
              trend: {
                value: `${k.recordsDeltaPct >= 0 ? "+" : ""}${k.recordsDeltaPct}%`,
                direction:
                  k.recordsDeltaPct >= 0 ? ("up" as const) : ("down" as const),
              },
            }
          : {})}
      />
      <KpiCard
        icon={<ChartLine className="h-4 w-4" />}
        title={t("overview.portfolioValue")}
        value={formatCurrencyUSD(k.totalAmountCents)}
        detail={t("overview.scopedLedger")}
      />
      <KpiCard
        icon={<CircleCheck className="h-4 w-4" />}
        title={t("nav.approvals")}
        value={String(pending)}
        detail={t("overview.awaitingReview")}
        tone={pending > 0 ? "warning" : "neutral"}
      />
      <KpiCard
        icon={<PlugConnection className="h-4 w-4" />}
        title={t("nav.webhooks")}
        value={hasRate ? `${rate}%` : "—"}
        detail={t("overview.webhookDelivery")}
        {...(hasRate ? { progress: { value: rate, max: 100 } } : {})}
        tone={(rate ?? 100) >= 90 ? "success" : "warning"}
      />
    </div>
  );
}

export function OverviewPage() {
  const { hooks, useHasPermission, recordsListPath, t, formatCurrencyUSD } =
    useAdminPageShell();
  const canReadRecords = useHasPermission("records:read");

  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [selected, setSelected] = useState<StrutRecord | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const analyticsQuery = hooks.useOverviewAnalytics(
    { range },
    { enabled: canReadRecords },
  );
  const recordsQuery = hooks.useRecords(
    { page: 1, pageSize: 10 },
    { enabled: canReadRecords },
  );

  const data = analyticsQuery.data;
  const kpis = data?.kpis;
  const recent = recordsQuery.data?.items.slice(0, 6) ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("nav.overview")}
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

      <SplitWorkspace
        inspectorOpen={inspectorOpen && Boolean(selected)}
        onInspectorOpenChange={setInspectorOpen}
        inspectorTitle={selected?.code ?? t("nav.overview")}
        inspectorDescription={selected?.title}
        inspector={selected ? <OverviewInspector selected={selected} /> : null}
      >
        <OverviewKpis kpis={kpis} series={data?.series ?? []} />

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-title font-semibold text-text-primary">
                  <ChartLine className="h-4 w-4 text-text-muted" />
                  <span>
                    {t("overview.velocity")} ({range})
                  </span>
                </h2>
                <span className="text-body text-text-muted tabular-nums">
                  {kpis?.activeRecords ?? 0} {t("overview.activeCount")}
                </span>
              </div>
              <AreaSparkChart
                data={(data?.series ?? []).map((s) => ({
                  label: s.label,
                  value: s.count,
                }))}
                height={260}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="flex items-center gap-2 text-title font-semibold text-text-primary">
                <ChartColumn className="h-4 w-4 text-text-muted" />
                <span>{t("overview.statusMix")}</span>
              </h2>
              <HorizontalBarList
                data={(data?.byStatus ?? []).map((item) => ({
                  ...item,
                  label:
                    item.label === "active"
                      ? t("status.active")
                      : item.label === "draft"
                        ? t("status.draft")
                        : item.label === "archived"
                          ? t("status.archived")
                          : item.label,
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="flex items-center justify-between border-b border-border-hairline px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-title font-semibold text-text-primary">
                <FileText className="h-4 w-4 text-text-muted" />
                <span>{t("overview.recentOperations")}</span>
              </h2>
              <Link
                to={recordsListPath}
                className="text-body font-medium text-accent hover:underline"
              >
                {t("overview.viewAll")}
              </Link>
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
                  className="group flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors duration-150 ease-out-strong hover:bg-surface-secondary/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-body font-medium text-text-primary">
                      {rec.title}
                    </p>
                    <p className="truncate text-meta text-text-muted">
                      <span className="font-mono">{rec.code}</span> ·{" "}
                      {rec.ownerName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden text-meta font-medium text-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:inline">
                      {t("overview.inspect")}
                    </span>
                    <span className="text-body text-text-secondary tabular-nums">
                      {formatCurrencyUSD(rec.amountCents)}
                    </span>
                    <StatusPill status={rec.status} />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </SplitWorkspace>
    </div>
  );
}
