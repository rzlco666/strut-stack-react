import type { TranslationKey } from "@strut/core";
import { Card, CardContent, CardHeader, StatusPill } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { StateCard } from "../components/common/RouteFallbacks";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function OverviewPage() {
  const { t, formatCurrencyUSD, formatDate } = useT();
  const canReadRecords = useHasPermission("records:read");
  const canReadNotifs = useHasPermission("notifications:read");

  const recordsQuery = strutHooks.useRecords(
    { page: 1, pageSize: 10 },
    { enabled: canReadRecords },
  );
  const notifsQuery = strutHooks.useNotifications({ enabled: canReadNotifs });

  if (recordsQuery.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(recordsQuery.error, t)}
        onRetry={() => recordsQuery.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const data = recordsQuery.data;
  const kpis = [
    { label: t("overview.totalRecords"), value: String(data?.total ?? 0) },
    {
      label: t("overview.activeRecords"),
      value: String(data?.summary.activeCount ?? 0),
    },
    {
      label: t("overview.archivedRecords"),
      value: String(data?.facets.status.archived ?? 0),
    },
    {
      label: t("overview.totalValue"),
      value: formatCurrencyUSD(data?.summary.totalAmountCents ?? 0),
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("nav.overview")}
      </h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-text-muted">{k.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {recordsQuery.isLoading ? "..." : k.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-sm font-semibold">
              {t("overview.recentRecords")}
            </h2>
            <Link
              to="/dashboard/data"
              className="text-xs font-medium text-accent hover:underline"
            >
              {t("nav.records")}
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data?.items ?? []).slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface/50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-text-primary">
                    {r.title}
                  </p>
                  <p className="text-text-muted">
                    {r.code} · {r.ownerName}
                  </p>
                </div>
                <StatusPill status={r.status} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-sm font-semibold">
              {t("overview.recentNotifications")}
            </h2>
            <Link
              to="/dashboard/notifications"
              className="text-xs font-medium text-accent hover:underline"
            >
              {t("nav.notifications")}
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {(notifsQuery.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">
                {t("notifications.empty")}
              </p>
            ) : (
              (notifsQuery.data ?? []).slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface/50 px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium">
                    {t(n.titleKey as TranslationKey, n.bodyParams ?? undefined)}
                  </span>
                  <span className="shrink-0 text-text-muted">
                    {formatDate(n.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
