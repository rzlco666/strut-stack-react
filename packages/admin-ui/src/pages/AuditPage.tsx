import {
  ArrowDownToLine,
  Database,
  FileText,
  Folder,
  Gear,
  Layers,
  Lock,
  Persons,
  Shield,
} from "@gravity-ui/icons";
import type { AuditLogEntry } from "@strut/core";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  SearchInput,
  SegmentedControl,
  StatusPill,
  Tabs,
} from "@strut/ui-web";
import {
  DataTablePagination,
  DateRangePicker,
  exportToCsv,
} from "@strut/ui-web/data-table";
import { MetricStrip, PageHeader } from "@strut/ui-web/showcase";
import { lazy, Suspense, useState } from "react";
import { queryPageGate, useAdminPageShell } from "../runtime";
import { useDebouncedValue } from "./lib/use-debounced-value";

const Timeline = lazy(() =>
  import("@strut/ui-web/showcase").then((m) => ({ default: m.Timeline })),
);
const AuditDetailSheet = lazy(() =>
  import("../widgets/AuditDetailSheet").then((m) => ({
    default: m.AuditDetailSheet,
  })),
);

export function AuditPage() {
  const {
    hooks,
    useHasPermission,
    resolveErrorMessage,
    t,
    formatDate,
    locale,
  } = useAdminPageShell();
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
  const debouncedSearch = useDebouncedValue(search, 250);
  const debouncedAction = useDebouncedValue(action, 250);

  const query = hooks.useAudit(
    {
      search: debouncedSearch || undefined,
      resource: resource === "all" ? undefined : resource,
      action: debouncedAction.trim() || undefined,
      dateFrom,
      dateTo,
      page,
      pageSize,
    },
    { enabled: canRead },
  );

  const blocked = queryPageGate(canRead, query, t, resolveErrorMessage);
  if (blocked) return blocked;

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const distinctResources = new Set(items.map((i) => i.resource)).size;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("audit.title")}
        description={t("audit.eventsRecorded", { count: total })}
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
              {
                value: "records",
                label: t("nav.records"),
                icon: <Database className="h-3.5 w-3.5" />,
              },
              {
                value: "users",
                label: t("nav.users"),
                icon: <Persons className="h-3.5 w-3.5" />,
              },
              {
                value: "groups",
                label: t("nav.groups"),
                icon: <Folder className="h-3.5 w-3.5" />,
              },
              {
                value: "rbac",
                label: t("nav.rbac"),
                icon: <Shield className="h-3.5 w-3.5" />,
              },
              {
                value: "settings",
                label: t("nav.settings"),
                icon: <Gear className="h-3.5 w-3.5" />,
              },
            ]}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: t("audit.title"),
            value: total,
            icon: <FileText className="h-3.5 w-3.5" />,
          },
          {
            label: t("audit.pageEvents"),
            value: items.length,
            icon: <Layers className="h-3.5 w-3.5" />,
          },
          {
            label: t("audit.resource"),
            value: distinctResources,
            icon: <Database className="h-3.5 w-3.5" />,
          },
          {
            label: t("audit.integrity"),
            value: t("audit.immutable"),
            icon: <Lock className="h-3.5 w-3.5 text-success" />,
          },
        ]}
      />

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
          <Suspense fallback={null}>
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
          </Suspense>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent tabIndex={0} className="overflow-x-auto p-0">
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

      {selected ? (
        <Suspense fallback={null}>
          <AuditDetailSheet
            entry={selected}
            onClose={() => setSelected(null)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
