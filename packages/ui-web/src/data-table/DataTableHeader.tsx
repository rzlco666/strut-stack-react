import { flexRender, type HeaderGroup } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "../foundation/cn";

export function DataTableHeader<TData>({
  headerGroups,
}: {
  headerGroups: HeaderGroup<TData>[];
}) {
  return (
    <thead className="sticky top-0 z-20 strut-glass border-b border-border-hairline">
      {headerGroups.map((hg) => (
        <tr key={hg.id}>
          {hg.headers.map((header) => {
            const canSort = header.column.getCanSort();
            const sorted = header.column.getIsSorted();
            const pinned = header.column.getIsPinned();
            return (
              <th
                key={header.id}
                style={{ width: header.getSize() }}
                className={cn(
                  "relative select-none px-3 py-2.5 text-left text-xs font-semibold text-text-muted",
                  pinned && "sticky left-0 z-30 bg-surface-elevated",
                )}
              >
                {header.isPlaceholder ? null : (
                  <button
                    type="button"
                    disabled={!canSort}
                    onClick={header.column.getToggleSortingHandler()}
                    className={cn(
                      "inline-flex items-center gap-1",
                      canSort && "hover:text-text-primary cursor-pointer",
                    )}
                  >
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                    {canSort ? (
                      sorted === "asc" ? (
                        <ArrowUp className="h-3 w-3 text-accent" />
                      ) : sorted === "desc" ? (
                        <ArrowDown className="h-3 w-3 text-accent" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )
                    ) : null}
                  </button>
                )}
                {header.column.getCanResize() ? (
                  <hr
                    aria-orientation="vertical"
                    onMouseDown={header.getResizeHandler()}
                    onTouchStart={header.getResizeHandler()}
                    className="absolute right-0 top-0 m-0 h-full w-1 border-0 cursor-col-resize hover:bg-accent/50"
                  />
                ) : null}
              </th>
            );
          })}
        </tr>
      ))}
    </thead>
  );
}
