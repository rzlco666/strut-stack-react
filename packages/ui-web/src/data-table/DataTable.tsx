import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { type ReactNode, useState } from "react";
import { cn } from "../foundation/cn";
import { DataTableBulkBar } from "./DataTableBulkBar";
import { DataTableHeader } from "./DataTableHeader";
import { DataTablePagination } from "./DataTablePagination";
import { DataTableSkeleton } from "./DataTableSkeleton";
import { DataTableToolbar } from "./DataTableToolbar";
import {
  type DataTableLabels,
  defaultDataTableLabels,
  type FacetFilterConfig,
} from "./types";

export interface DataTableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  isLoading?: boolean;
  search?: string;
  onSearchChange?: (search: string) => void;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  facets?: FacetFilterConfig[];
  facetValues?: Record<string, string[]>;
  onFacetChange?: (id: string, values: string[]) => void;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  onDateRangeChange?: (range: { dateFrom?: string; dateTo?: string }) => void;
  onResetFilters?: () => void;
  onExportCsv?: (selectedRows: TData[]) => void;
  bulkActions?: (selectedRows: TData[], clear: () => void) => ReactNode;
  locale?: "en" | "id";
  labels?: Partial<DataTableLabels>;
  getRowId?: (row: TData, index: number) => string;
  selectedRowId?: string | null;
  onRowClick?: (row: TData) => void;
}

function stopClickProp(e: { stopPropagation: () => void }) {
  e.stopPropagation();
}

function stopSpaceProp(e: { key: string; stopPropagation: () => void }) {
  if (e.key === " ") e.stopPropagation();
}

const SELECT_HANDLERS = {
  onClick: stopClickProp,
  onKeyDown: stopSpaceProp,
  onKeyUp: stopSpaceProp,
};

function getCellHandlers(columnId: string) {
  return columnId === "select" ? SELECT_HANDLERS : {};
}

export function DataTable<TData>({
  data,
  columns,
  total,
  page,
  pageSize,
  pageCount,
  isLoading,
  search = "",
  onSearchChange,
  sorting = [],
  onSortingChange,
  onPageChange,
  onPageSizeChange,
  facets,
  facetValues,
  onFacetChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  onResetFilters,
  onExportCsv,
  bulkActions,
  locale = "en",
  labels: customLabels,
  getRowId,
  selectedRowId,
  onRowClick,
}: DataTableProps<TData>) {
  const labels = { ...defaultDataTableLabels, ...customLabels };
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});

  const table = useReactTable({
    data,
    columns,
    ...(getRowId ? { getRowId } : {}),
    state: { sorting, rowSelection },
    manualSorting: true,
    manualPagination: true,
    enableRowSelection: true,
    columnResizeMode: "onChange",
    onRowSelectionChange: setRowSelection,
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      onSortingChange?.(next);
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);

  return (
    <div>
      {onSearchChange ? (
        <DataTableToolbar
          table={table}
          search={search}
          onSearchChange={onSearchChange}
          facets={facets}
          facetValues={facetValues}
          onFacetChange={onFacetChange}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateRangeChange={onDateRangeChange}
          onResetFilters={onResetFilters}
          onExportCsv={
            onExportCsv ? () => onExportCsv(selectedRows) : undefined
          }
          locale={locale}
          labels={labels}
        />
      ) : null}

      {isLoading ? (
        <DataTableSkeleton columns={columns.length} />
      ) : (
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain tactile-card">
          <table className="w-full border-collapse text-body tabular-nums">
            <DataTableHeader headerGroups={table.getHeaderGroups()} />
            <tbody className="divide-y divide-border-hairline">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-10 text-center text-body text-text-muted"
                  >
                    {labels.noResults}
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => {
                  const isActive =
                    selectedRowId !== undefined &&
                    selectedRowId !== null &&
                    row.id === selectedRowId;
                  return (
                    <tr
                      key={row.id}
                      onClick={
                        onRowClick ? () => onRowClick(row.original) : undefined
                      }
                      className={cn(
                        "group h-[38px] transition-colors duration-150 ease-out-strong",
                        onRowClick && "cursor-pointer",
                        isActive
                          ? "bg-accent-soft/45"
                          : "hover:bg-surface-secondary/60",
                      )}
                    >
                      {row.getVisibleCells().map((cell, cellIdx) => {
                        const pinned = cell.column.getIsPinned();
                        const leftOffset =
                          pinned === "left"
                            ? cell.column.getStart("left")
                            : undefined;
                        return (
                          <td
                            key={cell.id}
                            style={{ left: leftOffset }}
                            {...getCellHandlers(cell.column.id)}
                            className={cn(
                              "px-3.5 py-2",
                              cellIdx === 0
                                ? "font-medium text-text-primary"
                                : "text-text-secondary",
                              pinned && "sticky z-10 bg-surface-elevated",
                            )}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {onPageChange && onPageSizeChange ? (
        <DataTablePagination
          page={page}
          pageSize={pageSize}
          pageCount={pageCount}
          total={total}
          rowsPerPageLabel={labels.rowsPerPage}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      ) : null}

      {bulkActions ? (
        <DataTableBulkBar
          selectedCount={selectedRows.length}
          label={labels.selected.replace(
            "{count}",
            String(selectedRows.length),
          )}
        >
          {bulkActions(selectedRows, () => setRowSelection({}))}
        </DataTableBulkBar>
      ) : null}
    </div>
  );
}
