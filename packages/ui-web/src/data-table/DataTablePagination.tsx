import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { useId } from "react";
import { Button } from "../primitives/Button";
import { Select } from "../primitives/Select";

export interface DataTablePaginationProps {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
  rowsPerPageLabel?: string;
  totalLabel?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function DataTablePagination({
  page,
  pageSize,
  pageCount,
  total,
  rowsPerPageLabel = "Rows per page",
  totalLabel = "total",
  onPageChange,
  onPageSizeChange,
}: DataTablePaginationProps) {
  const rowsLabelId = useId();
  const safeRowsLabel = rowsPerPageLabel.trim() || "Rows per page";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-xs text-text-muted tabular-nums">
      <span>
        {total} {totalLabel}
      </span>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span id={rowsLabelId}>{safeRowsLabel}</span>
          <Select
            aria-labelledby={rowsLabelId}
            value={String(pageSize)}
            onValueChange={(v) => onPageSizeChange(Number(v))}
            options={[
              { value: "10", label: "10" },
              { value: "15", label: "15" },
              { value: "20", label: "20" },
              { value: "25", label: "25" },
              { value: "50", label: "50" },
            ]}
          />
        </div>
        <span>
          {page} / {Math.max(1, pageCount)}
        </span>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
