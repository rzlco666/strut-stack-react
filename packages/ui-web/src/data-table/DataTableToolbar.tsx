import { ArrowDownToLine, ArrowRotateLeft } from "@gravity-ui/icons";
import type { Table } from "@tanstack/react-table";
import { useEffect, useRef, useState } from "react";
import { Badge } from "../primitives/Badge";
import { Button } from "../primitives/Button";
import { SearchInput } from "../primitives/SearchInput";
import { ColumnControls } from "./ColumnControls";
import { DateRangePicker } from "./DateRangePicker";
import { FacetedFilter } from "./FacetedFilter";
import {
  type DataTableLabels,
  defaultDataTableLabels,
  type FacetFilterConfig,
} from "./types";

export interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  search: string;
  onSearchChange: (value: string) => void;
  facets?: FacetFilterConfig[] | undefined;
  facetValues?: Record<string, string[]> | undefined;
  onFacetChange?: ((id: string, values: string[]) => void) | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  onDateRangeChange?:
    | ((range: { dateFrom?: string; dateTo?: string }) => void)
    | undefined;
  onResetFilters?: (() => void) | undefined;
  onExportCsv?: (() => void) | undefined;
  locale?: "en" | "id" | undefined;
  labels?: Partial<DataTableLabels> | undefined;
}

export function DataTableToolbar<TData>({
  table,
  search,
  onSearchChange,
  facets = [],
  facetValues = {},
  onFacetChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  onResetFilters,
  onExportCsv,
  locale = "en",
  labels: customLabels,
}: DataTableToolbarProps<TData>) {
  const labels = { ...defaultDataTableLabels, ...customLabels };
  const [draft, setDraft] = useState(search);
  const onSearchChangeRef = useRef(onSearchChange);
  onSearchChangeRef.current = onSearchChange;

  useEffect(() => {
    setDraft(search);
  }, [search]);

  useEffect(() => {
    const id = setTimeout(() => {
      if (draft !== search) onSearchChangeRef.current(draft);
    }, 250);
    return () => clearTimeout(id);
  }, [draft, search]);

  const activeChips = Object.entries(facetValues).flatMap(([id, vals]) =>
    vals.map((v) => ({ id, value: v })),
  );
  const hasFilters = Boolean(
    search || dateFrom || dateTo || activeChips.length > 0,
  );

  return (
    <div className="space-y-2 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={draft}
            onChange={setDraft}
            placeholder={labels.searchPlaceholder}
            className="w-60"
          />
          {facets.map((f) => (
            <FacetedFilter
              key={f.id}
              title={f.title}
              options={f.options}
              selected={facetValues[f.id] ?? []}
              onChange={(next) => onFacetChange?.(f.id, next)}
            />
          ))}
          {onDateRangeChange ? (
            <DateRangePicker
              dateFrom={dateFrom}
              dateTo={dateTo}
              locale={locale}
              label={labels.dateRange}
              onChange={onDateRangeChange}
            />
          ) : null}
          {hasFilters && onResetFilters ? (
            <Button variant="ghost" size="sm" onClick={onResetFilters}>
              <ArrowRotateLeft className="h-3.5 w-3.5" />
              {labels.clearFilters}
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {onExportCsv ? (
            <Button variant="secondary" size="sm" onClick={onExportCsv}>
              <ArrowDownToLine className="h-3.5 w-3.5 text-text-muted" />
              {labels.exportCsv}
            </Button>
          ) : null}
          <ColumnControls table={table} label={labels.columns} />
        </div>
      </div>
      {activeChips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((chip) => (
            <Badge key={`${chip.id}-${chip.value}`} tone="accent">
              <span>{chip.value}</span>
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}
