import {
  Badge,
  Card,
  CardContent,
  DataTablePagination,
  DateRangePicker,
  Input,
  SearchInput,
  Select,
} from "@strut/ui-web";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function AuditPage() {
  const { t, locale, formatDate } = useT();
  const canRead = useHasPermission("audit:read");
  const [search, setSearch] = useState("");
  const [resource, setResource] = useState("all");
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState<string | undefined>();
  const [dateTo, setDateTo] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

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

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("audit.title")}
      </h1>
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
        <Select
          value={resource}
          onValueChange={(v) => {
            setResource(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: t("common.all") },
            { value: "records", label: "records" },
            { value: "users", label: "users" },
            { value: "groups", label: "groups" },
            { value: "rbac", label: "rbac" },
            { value: "settings", label: "settings" },
          ]}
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

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-xs">
            <thead className="border-b border-border-hairline text-left text-text-muted">
              <tr>
                <th className="px-4 py-2.5">{t("audit.actor")}</th>
                <th className="px-4 py-2.5">{t("audit.action")}</th>
                <th className="px-4 py-2.5">{t("audit.resource")}</th>
                <th className="px-4 py-2.5">{t("audit.target")}</th>
                <th className="px-4 py-2.5">Metadata</th>
                <th className="px-4 py-2.5">{t("audit.timestamp")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {items.map((a) => {
                const meta = a.metadata ? JSON.stringify(a.metadata) : "-";
                return (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-medium">
                      {a.actorEmail ?? "system"}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{a.action}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="neutral">{a.resource}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-text-muted">
                      {a.targetId ?? "-"}
                    </td>
                    <td
                      title={a.metadata ? meta : undefined}
                      className="max-w-56 truncate px-4 py-2.5 font-mono text-text-muted"
                    >
                      {meta}
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {formatDate(a.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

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
    </div>
  );
}
