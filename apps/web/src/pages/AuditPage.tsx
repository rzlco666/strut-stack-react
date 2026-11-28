import { ArrowDownToLine } from "@gravity-ui/icons";
import type { AuditLogEntry } from "@strut/core";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  DataTablePagination,
  DateRangePicker,
  EmptyState,
  exportToCsv,
  Input,
  KpiCard,
  PageHeader,
  SearchInput,
  SegmentedControl,
  StatusPill,
  Tabs,
  Timeline,
} from "@strut/ui-web";
import { useState } from "react";
import { AuditDetailSheet } from "../components/audit/AuditDetailSheet";
import { StateCard } from "../components/common/RouteFallbacks";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function AuditPage() {
  const { t, locale, formatDate } = useT();
  const canRead = useHasPermission("audit:read");
  const [view, setView] = useState<"table" | "timeline">("table");
  const [search, setSearch] = useState("");
  const [resource, setResource] = useState("all");
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState<string | undefined>();
  const [dateTo, setDateTo] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  const query = strutHooks.useAudit(
    {
      search: search || undefined,
      resource: resource === "all" ? undefined : resource,
      action: action.trim() || undefined,
      dateFrom,
      dateTo,
      page,
      pageSize,
    },
    { enabled: canRead },
  );

  if (!canRead) return <ForbiddenView />;
  if (query.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(query.error, t)}
        onRetry={() => query.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const distinctResources = new Set(items.map((i) => i.resource)).size;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("audit.title")}
        description={`${total} events recorded`}
        actions={
          <div className="flex items-center gap-2">
            <SegmentedControl
              value={view}
              onChange={setView}
              options={[
                { value: "table", label: "Table" },
                { value: "timeline", label: "Timeline" },
              ]}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                exportToCsv(
                  "audit-log.csv",
                  ["Actor", "Action", "Resource", "Target", "Timestamp"],
                  items.map((a) => [
                    a.actorEmail ?? "system",
                    a.action,
                    a.resource,
                    a.targetId ?? "-",
                    a.createdAt,
                  ]),
                )
              }
            >
              <ArrowDownToLine className="h-3.5 w-3.5 text-text-muted" />
              {t("table.exportCsv")}
            </Button>
          </div>
        }
        tabs={
          <Tabs
            value={resource}
            variant="underline"
            onChange={(v) => {
              setResource(v);
              setPage(1);
            }}
            items={[
              { value: "all", label: t("common.all") },
              { value: "records", label: "records" },
              { value: "users", label: "users" },
              { value: "groups", label: "groups" },
              { value: "rbac", label: "rbac" },
              { value: "settings", label: "settings" },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard title={t("audit.title")} value={total} tone="accent" />
        <KpiCard title="Page events" value={items.length} />
        <KpiCard
          title={t("audit.resource")}
          value={distinctResources}
          tone="success"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={t("common.search")}
          className="w-60"
        />
        <Input
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          placeholder={t("audit.action")}
          className="w-40"
        />
        <DateRangePicker
          dateFrom={dateFrom}
          dateTo={dateTo}
          locale={locale}
          onChange={(r) => {
            setDateFrom(r.dateFrom);
            setDateTo(r.dateTo);
            setPage(1);
          }}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState title={t("common.noResults")} />
      ) : view === "timeline" ? (
        <Card className="p-4">
          <Timeline
            items={items.map((a) => ({
              id: a.id,
              time: formatDate(a.createdAt),
              title: `${a.actorEmail ?? "system"} · ${a.action}`,
              description: `${a.resource}${a.targetId ? ` (${a.targetId})` : ""}`,
              tone: a.action.includes("delete") ? "destructive" : "accent",
              onClick: () => setSelected(a),
            }))}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full border-collapse text-xs">
              <thead className="border-b border-border-hairline bg-surface-secondary/60 text-left text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">{t("audit.actor")}</th>
                  <th className="px-4 py-2.5">{t("audit.action")}</th>
                  <th className="px-4 py-2.5">{t("audit.resource")}</th>
                  <th className="px-4 py-2.5">{t("audit.target")}</th>
                  <th className="px-4 py-2.5">{t("audit.timestamp")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {items.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setSelected(a)}
                    className="cursor-pointer transition-colors hover:bg-surface-secondary/50"
                  >
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                        <Avatar name={a.actorEmail ?? "System"} size="xs" />
                        <span>{a.actorEmail ?? "system"}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-text-primary">
                      {a.action}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral">{a.resource}</Badge>
                        <StatusPill status={a.severity ?? "info"} />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-text-muted">
                      {a.targetId ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-text-muted">
                      {formatDate(a.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        total={total}
        rowsPerPageLabel={t("table.rowsPerPage")}
        onPageChange={setPage}
        onPageSizeChange={(ps) => {
          setPageSize(ps);
          setPage(1);
        }}
      />

      <AuditDetailSheet entry={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
