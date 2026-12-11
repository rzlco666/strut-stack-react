import {
  CircleCheck,
  Database,
  Layers,
  Plus,
  TriangleExclamation,
} from "@gravity-ui/icons";
import {
  type BulkRecordActionInput,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  RECORD_STATUSES,
  type RecordsQuery,
  type StrutRecord,
} from "@strut/core";
import { Button, Tabs, useToast } from "@strut/ui-web";
import { DataTable, exportToCsv } from "@strut/ui-web/data-table";
import { AlertDialog } from "@strut/ui-web/overlays";
import { KpiCard, PageHeader } from "@strut/ui-web/showcase";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, useState } from "react";
import { queryPageGate, useAdminPageShell } from "../runtime";
import { buildRecordColumns } from "../widgets/records/records-columns";
import { apiToSorting, sortingToApi } from "./lib/records-search";

const RecordDetailSheet = lazy(() =>
  import("../widgets/records/RecordDetailSheet").then((m) => ({
    default: m.RecordDetailSheet,
  })),
);
const RecordFormSheet = lazy(() =>
  import("../widgets/records/RecordFormSheet").then((m) => ({
    default: m.RecordFormSheet,
  })),
);
const RecordsKanban = lazy(() =>
  import("../widgets/records/RecordsKanban").then((m) => ({
    default: m.RecordsKanban,
  })),
);

const RECORDS_ROUTE = "/dashboard/data" as const;

function exportRecordsCsv(selected: StrutRecord[], fallback: StrutRecord[]) {
  const rows = (selected.length > 0 ? selected : fallback).map((r) => [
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
}

const mergeSearchPatch = (
  prev: Partial<RecordsQuery>,
  patch: Partial<RecordsQuery>,
  resetPage: boolean,
): Partial<RecordsQuery> => ({
  ...prev,
  ...patch,
  ...(resetPage ? { page: 1 } : {}),
});

const toSorting = (sort?: string[]) => apiToSorting(sort ?? ["createdAt.desc"]);

function createActionButton(
  canCreate: boolean,
  label: string,
  onClick: () => void,
) {
  if (!canCreate) return null;
  return (
    <Button size="sm" onClick={onClick}>
      <Plus className="h-3.5 w-3.5" />
      {label}
    </Button>
  );
}

function resolveActiveTab(search: {
  status?: readonly string[] | undefined;
  priority?: readonly string[] | undefined;
}) {
  if (search.status?.length === 1) return search.status[0] ?? "all";
  return search.priority?.includes("high") ? "high" : "all";
}

export function RecordsPage() {
  const {
    hooks,
    useHasPermission,
    resolveErrorMessage,
    t,
    formatCurrencyUSD,
    formatDate,
  } = useAdminPageShell();
  const { toast } = useToast();
  const canRead = useHasPermission("records:read");
  const canCreate = useHasPermission("records:create");
  const canUpdate = useHasPermission("records:update");
  const canDelete = useHasPermission("records:delete");

  const search = useSearch({ from: RECORDS_ROUTE });
  const navigate = useNavigate({ from: RECORDS_ROUTE });
  const query = hooks.useRecords(search, { enabled: canRead });
  const updateMut = hooks.useUpdateRecord();
  const bulkMut = hooks.useBulkRecords();

  const viewMode = "table" as const;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<StrutRecord | null>(null);
  const [editing, setEditing] = useState<StrutRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    ids: string[];
    clear?: () => void;
  } | null>(null);

  const sorting = useMemo(() => toSorting(search.sort), [search.sort]);

  const setSearch = (patch: Partial<RecordsQuery>, resetPage = false) => {
    navigate({
      search: (prev: Partial<RecordsQuery>) =>
        mergeSearchPatch(prev, patch, resetPage),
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
      resolveErrorMessage,
    ],
  );

  const blocked = queryPageGate(canRead, query, t, resolveErrorMessage);
  if (blocked) return blocked;

  const data = query.data;
  const activeTab = resolveActiveTab(search);
  const _facets = [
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
    status?: (typeof RECORD_STATUSES)[number],
  ) => {
    const payload: BulkRecordActionInput =
      action === "setStatus"
        ? { ids, action, status: status ?? "active" }
        : { ids, action };
    bulkMut.mutate(payload, {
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
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("records.title")}
        description={t("records.subtitle")}
        actions={createActionButton(canCreate, t("records.newRecord"), () => {
          setEditing(null);
          setSheetOpen(true);
        })}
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

      <RecordsViewContent
        viewMode={viewMode}
        data={data}
        isLoading={query.isLoading}
        columns={columns}
        facets={_facets}
        sorting={sorting}
        search={search}
        setSearch={setSearch}
        canUpdate={canUpdate}
        canDelete={canDelete}
        handleBulk={handleBulk}
        detailRecord={detailRecord}
        setDetailRecord={setDetailRecord}
        setDeleteTarget={setDeleteTarget}
      />
      <RecordsModals
        detailRecord={detailRecord}
        setDetailRecord={setDetailRecord}
        canUpdate={canUpdate}
        setEditing={setEditing}
        setSheetOpen={setSheetOpen}
        sheetOpen={sheetOpen}
        editing={editing}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        handleBulk={handleBulk}
      />
    </div>
  );
}

function RecordsModals({
  detailRecord,
  setDetailRecord,
  canUpdate,
  setEditing,
  setSheetOpen,
  sheetOpen,
  editing,
  deleteTarget,
  setDeleteTarget,
  handleBulk,
}: {
  detailRecord: StrutRecord | null;
  setDetailRecord: (r: StrutRecord | null) => void;
  canUpdate: boolean;
  setEditing: (r: StrutRecord | null) => void;
  setSheetOpen: (v: boolean) => void;
  sheetOpen: boolean;
  editing: StrutRecord | null;
  deleteTarget: { ids: string[]; clear?: () => void } | null;
  setDeleteTarget: (v: { ids: string[]; clear?: () => void } | null) => void;
  handleBulk: (
    ids: string[],
    action: "archive" | "delete" | "setStatus",
    clear?: () => void,
    status?: "draft" | "active" | "archived",
  ) => void;
}) {
  const { hooks, t } = useAdminPageShell();
  const bulkMut = hooks.useBulkRecords();
  return (
    <>
      {detailRecord ? (
        <Suspense fallback={null}>
          <RecordDetailSheet
            record={detailRecord}
            onClose={() => setDetailRecord(null)}
            canUpdate={canUpdate}
            onEdit={(r) => {
              setEditing(r);
              setSheetOpen(true);
            }}
          />
        </Suspense>
      ) : null}

      {sheetOpen ? (
        <Suspense fallback={null}>
          <RecordFormSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            editing={editing}
          />
        </Suspense>
      ) : null}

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
    </>
  );
}

function RecordsViewContent({
  viewMode,
  data,
  isLoading,
  columns,
  facets,
  sorting,
  search,
  setSearch,
  canUpdate,
  canDelete,
  handleBulk,
  detailRecord,
  setDetailRecord,
  setDeleteTarget,
}: {
  viewMode: "table" | "kanban";
  data: ReturnType<
    ReturnType<typeof useAdminPageShell>["hooks"]["useRecords"]
  >["data"];
  isLoading: boolean;
  columns: Parameters<typeof DataTable<StrutRecord>>[0]["columns"];
  facets: NonNullable<Parameters<typeof DataTable<StrutRecord>>[0]["facets"]>;
  sorting: ReturnType<typeof apiToSorting>;
  search: Partial<RecordsQuery>;
  setSearch: (patch: Partial<RecordsQuery>, resetPage?: boolean) => void;
  canUpdate: boolean;
  canDelete: boolean;
  handleBulk: (
    ids: string[],
    action: "archive" | "delete" | "setStatus",
    clear?: () => void,
    status?: "draft" | "active" | "archived",
  ) => void;
  detailRecord: StrutRecord | null;
  setDetailRecord: (r: StrutRecord | null) => void;
  setDeleteTarget: (v: { ids: string[]; clear?: () => void } | null) => void;
}) {
  const { hooks, locale, t } = useAdminPageShell();
  const navigate = useNavigate({ from: RECORDS_ROUTE });
  const updateMut = hooks.useUpdateRecord();
  const { toast } = useToast();
  const query = { isLoading };
  return (
    <>
      {viewMode === "kanban" ? (
        <Suspense fallback={null}>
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
        </Suspense>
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
          onExportCsv={(selected) =>
            exportRecordsCsv(selected, data?.items ?? [])
          }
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
    </>
  );
}
