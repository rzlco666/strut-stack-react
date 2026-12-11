import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { cn } from "../../foundation/cn";

export interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  compact?: boolean;
  className?: string;
}

function buildPages(
  page: number,
  pageCount: number,
): (number | "ellipsis-l" | "ellipsis-r")[] {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const items: (number | "ellipsis-l" | "ellipsis-r")[] = [1];
  if (page > 3) items.push("ellipsis-l");
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);
  for (let p = start; p <= end; p += 1) items.push(p);
  if (page < pageCount - 2) items.push("ellipsis-r");
  items.push(pageCount);
  return items;
}

export function Pagination({
  page,
  pageCount,
  onPageChange,
  compact = false,
  className,
}: PaginationProps) {
  const safePageCount = Math.max(1, pageCount);
  const pages = buildPages(page, safePageCount);

  return (
    <nav
      aria-label="Pagination"
      className={cn("inline-flex max-w-full items-center gap-1", className)}
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border-hairline bg-surface-elevated text-text-secondary transition-colors hover:bg-surface-secondary disabled:opacity-40"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>
      <span
        className={cn(
          "inline-flex h-8 items-center px-2 font-mono text-meta tabular-nums text-text-secondary",
          !compact && "@sm:hidden",
        )}
      >
        {page} / {safePageCount}
      </span>
      {!compact ? (
        <div className="hidden items-center gap-1 @sm:inline-flex">
          {pages.map((item) =>
            typeof item === "string" ? (
              <span
                key={item}
                className="px-1.5 font-mono text-meta text-text-muted"
              >
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center rounded-control px-2 font-mono text-meta tabular-nums transition-colors",
                  item === page
                    ? "bg-primary-bg text-primary-fg shadow-[var(--strut-shadow-button)]"
                    : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
                )}
              >
                {item}
              </button>
            ),
          )}
        </div>
      ) : null}
      <button
        type="button"
        disabled={page >= safePageCount}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border-hairline bg-surface-elevated text-text-secondary transition-colors hover:bg-surface-secondary disabled:opacity-40"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </nav>
  );
}
