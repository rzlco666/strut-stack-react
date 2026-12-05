import {
  ChartColumn,
  ChartLine,
  CircleCheck,
  Database,
  FileText,
  Layers,
  PlugConnection,
} from "@gravity-ui/icons";
import type { AnalyticsRange, StrutRecord } from "@strut/core";
import {
  AreaSparkChart,
  Card,
  CardContent,
  HorizontalBarList,
  InspectorSection,
  KpiCard,
  PageHeader,
  PropertyList,
  SegmentedControl,
  SplitWorkspace,
  StatusPill,
} from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { strutHooks } from "../lib/api-client";
import { useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function OverviewPage() {
  const { t, formatCurrencyUSD, formatDate } = useT();
  const canReadRecords = useHasPermission("records:read");

  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [selected, setSelected] = useState<StrutRecord | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const analyticsQuery = strutHooks.useOverviewAnalytics(
    { range },
    { enabled: canReadRecords },
  );
  const recordsQuery = strutHooks.useRecords(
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
                    {
                      label: t("records.colCategory"),
                      value: selected.category,
                    },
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
          ) : null
        }
      >
        <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          <KpiCard
            icon={<Database className="h-4 w-4" />}
            tone="accent"
            title={t("overview.totalRecords")}
            value={String(kpis?.totalRecords ?? 0)}
            detail={`${kpis?.activeRecords ?? 0} ${t("overview.activeCount")} · ${kpis?.criticalRecords ?? 0} ${t("overview.highPriority")}`}
            sparkline={(data?.series ?? []).map((s) => s.count)}
            trend={
              kpis
                ? {
                    value: `${kpis.recordsDeltaPct >= 0 ? "+" : ""}${kpis.recordsDeltaPct}%`,
                    direction: kpis.recordsDeltaPct >= 0 ? "up" : "down",
                  }
                : undefined
            }
          />
          <KpiCard
            icon={<Layers className="h-4 w-4" />}
            tone="success"
            title={t("overview.portfolioValue")}
            value={formatCurrencyUSD(kpis?.totalAmountCents ?? 0)}
            detail={t("overview.scopedLedger")}
            sparkline={(data?.series ?? []).map((s) => s.amountCents)}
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
            icon={<CircleCheck className="h-4 w-4" />}
            title={t("nav.approvals")}
            value={
              kpis?.pendingApprovals === null ||
              kpis?.pendingApprovals === undefined
                ? "—"
                : String(kpis.pendingApprovals)
            }
            detail={t("overview.awaitingReview")}
            tone={(kpis?.pendingApprovals ?? 0) > 0 ? "warning" : "success"}
          />
          <KpiCard
            icon={<PlugConnection className="h-4 w-4" />}
            title={t("nav.webhooks")}
            value={
              kpis?.webhookSuccessRate === null ||
              kpis?.webhookSuccessRate === undefined
                ? "—"
                : `${kpis.webhookSuccessRate}%`
            }
            detail={t("overview.webhookDelivery")}
            {...(kpis?.webhookSuccessRate !== null &&
            kpis?.webhookSuccessRate !== undefined
              ? { progress: { value: kpis.webhookSuccessRate, max: 100 } }
              : {})}
            tone={
              (kpis?.webhookSuccessRate ?? 100) >= 90 ? "success" : "warning"
            }
          />
        </div>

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
                to="/dashboard/data"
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
