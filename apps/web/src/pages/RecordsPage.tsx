import {
  CircleCheck,
  Database,
  Layers,
  Plus,
  TriangleExclamation,
} from "@gravity-ui/icons";
import {
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  RECORD_STATUSES,
  type RecordsQuery,
  type StrutRecord,
} from "@strut/core";
import {
  AlertDialog,
  Button,
  DataTable,
  exportToCsv,
  KpiCard,
  PageHeader,
  SegmentedControl,
  Tabs,
  useToast,
} from "@strut/ui-web";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { RecordDetailSheet } from "../components/records/RecordDetailSheet";
import { RecordFormSheet } from "../components/records/RecordFormSheet";
import { RecordsKanban } from "../components/records/RecordsKanban";
import { buildRecordColumns } from "../components/records/records-columns";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";
import { apiToSorting, sortingToApi } from "../lib/records-search";

export function RecordsPage() {
  const { t, locale, formatCurrencyUSD, formatDate } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("records:read");
  const canCreate = useHasPermission("records:create");
  const canUpdate = useHasPermission("records:update");
  const canDelete = useHasPermission("records:delete");

  const search = useSearch({ from: "/dashboard/data" });
  const navigate = useNavigate({ from: "/dashboard/data" });
  const query = strutHooks.useRecords(search, { enabled: canRead });
  const updateMut = strutHooks.useUpdateRecord();
  const bulkMut = strutHooks.useBulkRecords();

  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<StrutRecord | null>(null);
  const [editing, setEditing] = useState<StrutRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    ids: string[];
    clear?: () => void;
  } | null>(null);

  const sorting = useMemo(
    () => apiToSorting(search.sort ?? ["createdAt.desc"]),
    [search.sort],
  );

  const setSearch = (patch: Partial<RecordsQuery>, resetPage = false) => {
    navigate({
      search: (prev: Partial<RecordsQuery>) => ({
        ...prev,
        ...patch,
        ...(resetPage ? { page: 1 } : {}),
      }),
    });
  };

  const { mutate: updateRecord } = updateMut;

  const columns = useMemo(
    () =>
      buildRecordColumns({
        t,
        formatCurrencyUSD,
        formatDate,
        canUpdate,
        canDelete,
        onEdit: (r) => {
          setEditing(r);
          setSheetOpen(true);
        },
        onArchive: (r) => {
          updateRecord(
            { id: r.id, input: { status: "archived" } },
            {
              onSuccess: () => toast({ title: t("common.updated") }),
              onError: (err) =>
                toast({
                  title: t("common.errorTitle"),
                  description: resolveErrorMessage(err, t),
                }),
            },
          );
        },
        onDelete: (r) => setDeleteTarget({ ids: [r.id] }),
      }),
    [
      t,
      formatCurrencyUSD,
      formatDate,
      canUpdate,
      canDelete,
      updateRecord,
      toast,
    ],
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

  const data = query.data;
  const activeTab =
    search.status?.length === 1
      ? (search.status[0] ?? "all")
      : search.priority?.includes("high")
        ? "high"
        : "all";
  const facets = [
    {
      id: "status",
      title: t("records.colStatus"),
      options: RECORD_STATUSES.map((v) => ({
        value: v,
        label: v,
        count: data?.facets.status[v] ?? 0,
      })),
    },
    {
      id: "priority",
      title: t("records.colPriority"),
      options: RECORD_PRIORITIES.map((v) => ({
        value: v,
        label: v,
        count: data?.facets.priority[v] ?? 0,
      })),
    },
    {
      id: "category",
      title: t("records.colCategory"),
      options: RECORD_CATEGORIES.map((v) => ({
        value: v,
        label: v,
        count: data?.facets.category[v] ?? 0,
      })),
    },
  ];

  const handleBulk = (
    ids: string[],
    action: "archive" | "delete" | "setStatus",
    clear?: () => void,
    status?: "active",
  ) => {
    bulkMut.mutate(
      { ids, action, status },
      {
        onSuccess: () => {
          clear?.();
          setDeleteTarget(null);
          toast({ title: t("common.updated") });
        },
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("records.title")}
        description={t("records.subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "table", label: "Table" },
                { value: "kanban", label: "Kanban" },
              ]}
            />
            {canCreate ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("records.newRecord")}
              </Button>
            ) : null}
          </div>
        }
        tabs={
          <Tabs
            value={activeTab}
            variant="underline"
            onChange={(v) => {
              if (v === "all") {
                setSearch({ status: undefined, priority: undefined }, true);
              } else if (v === "high") {
                setSearch(
                  { status: undefined, priority: ["high", "critical"] },
                  true,
                );
              } else {
                setSearch(
                  {
                    status: [v as "active" | "draft" | "archived"],
                    priority: undefined,
                  },
                  true,
                );
              }
            }}
            items={[
              { value: "all", label: t("common.all"), count: data?.total ?? 0 },
              {
                value: "active",
                label: t("status.active"),
                count: data?.facets.status.active ?? 0,
              },
              {
                value: "high",
                label: t("priority.high"),
                count:
                  (data?.facets.priority.high ?? 0) +
                  (data?.facets.priority.critical ?? 0),
              },
              {
                value: "draft",
                label: t("status.draft"),
                count: data?.facets.status.draft ?? 0,
              },
              {
                value: "archived",
                label: t("status.archived"),
                count: data?.facets.status.archived ?? 0,
              },
            ]}
          />
        }
      />

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(210px,1fr))]">
        <KpiCard
          icon={<Database className="h-4 w-4" />}
          title={t("overview.totalRecords")}
          value={data?.total ?? 0}
          tone="accent"
        />
        <KpiCard
          icon={<CircleCheck className="h-4 w-4" />}
          title={t("overview.activeRecords")}
          value={data?.summary.activeCount ?? 0}
          tone="success"
        />
        <KpiCard
          icon={<TriangleExclamation className="h-4 w-4" />}
          title={t("priority.high")}
          value={
            (data?.facets.priority.high ?? 0) +
            (data?.facets.priority.critical ?? 0)
          }
          tone="warning"
        />
        <KpiCard
          icon={<Layers className="h-4 w-4" />}
          title={t("overview.totalValue")}
          value={formatCurrencyUSD(data?.summary.totalAmountCents ?? 0)}
        />
      </div>

      {viewMode === "kanban" ? (
        <RecordsKanban
          items={data?.items ?? []}
          canUpdate={canUpdate}
          onSelect={(r) => setDetailRecord(r)}
          onMoveStatus={(r, next) =>
            updateMut.mutate(
              { id: r.id, input: { status: next } },
              { onSuccess: () => toast({ title: t("common.updated") }) },
            )
          }
        />
      ) : (
        <DataTable
          data={data?.items ?? []}
          columns={columns}
          onRowClick={(r) => setDetailRecord(r)}
          selectedRowId={detailRecord?.id ?? null}
          total={data?.total ?? 0}
          page={data?.page ?? search.page ?? 1}
          pageSize={data?.pageSize ?? search.pageSize ?? 15}
          pageCount={data?.pageCount ?? 1}
          isLoading={query.isLoading}
          locale={locale}
          search={search.search ?? ""}
          onSearchChange={(v) => setSearch({ search: v || undefined }, true)}
          sorting={sorting}
          onSortingChange={(s) => setSearch({ sort: sortingToApi(s) })}
          onPageChange={(page) => setSearch({ page })}
          onPageSizeChange={(pageSize) =>
            setSearch({ pageSize: pageSize as 10 | 15 | 25 | 50 }, true)
          }
          facets={facets}
          facetValues={{
            status: search.status ?? [],
            priority: search.priority ?? [],
            category: search.category ?? [],
          }}
          onFacetChange={(id, vals) =>
            setSearch(
              {
                [id]: vals.length > 0 ? vals : undefined,
              } as Partial<RecordsQuery>,
              true,
            )
          }
          dateFrom={search.dateFrom}
          dateTo={search.dateTo}
          onDateRangeChange={(r) =>
            setSearch({ dateFrom: r.dateFrom, dateTo: r.dateTo }, true)
          }
          onResetFilters={() =>
            navigate({
              search: {
                page: 1,
                pageSize: search.pageSize ?? 15,
                sort: ["createdAt.desc"],
              },
            })
          }
          onExportCsv={(selected) => {
            const rows = (
              selected.length > 0 ? selected : (data?.items ?? [])
            ).map((r) => [
              r.code,
              r.title,
              r.status,
              r.priority,
              r.category,
              (r.amountCents / 100).toFixed(2),
              r.ownerName,
              r.createdAt,
            ]);
            exportToCsv(
              "records.csv",
              [
                "Code",
                "Title",
                "Status",
                "Priority",
                "Category",
                "USD",
                "Owner",
                "Created",
              ],
              rows,
            );
          }}
          labels={{
            searchPlaceholder: t("table.searchPlaceholder"),
            clearFilters: t("table.clearFilters"),
            columns: t("table.columns"),
            exportCsv: t("table.exportCsv"),
            noResults: t("common.noResults"),
            rowsPerPage: t("table.rowsPerPage"),
            selected: t("table.selected"),
          }}
          bulkActions={(selected, clear) => (
            <>
              {canUpdate ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleBulk(
                        selected.map((r) => r.id),
                        "setStatus",
                        clear,
                        "active",
                      )
                    }
                  >
                    {t("common.activate")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handleBulk(
                        selected.map((r) => r.id),
                        "archive",
                        clear,
                      )
                    }
                  >
                    {t("common.archive")}
                  </Button>
                </>
              ) : null}
              {canDelete ? (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    setDeleteTarget({
                      ids: selected.map((r) => r.id),
                      clear,
                    })
                  }
                >
                  {t("common.delete")}
                </Button>
              ) : null}
            </>
          )}
        />
      )}

      <RecordDetailSheet
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
        canUpdate={canUpdate}
        onEdit={(r) => {
          setEditing(r);
          setSheetOpen(true);
        }}
      />

      <RecordFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editing={editing}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        title={t("common.confirmDeleteTitle")}
        description={t("common.confirmDeleteDesc")}
        tone="destructive"
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        pending={bulkMut.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            handleBulk(deleteTarget.ids, "delete", deleteTarget.clear);
          }
        }}
      />
    </div>
  );
}
