import { ArrowDown, ArrowUp, ChevronsExpandVertical } from "@gravity-ui/icons";
import { flexRender, type HeaderGroup } from "@tanstack/react-table";
import { cn } from "../foundation/cn";

export function DataTableHeader<TData>({
  headerGroups,
}: {
  headerGroups: HeaderGroup<TData>[];
}) {
  return (
    <thead className="sticky top-0 z-20 bg-surface-secondary/70 backdrop-blur-md border-b border-border-hairline">
      {headerGroups.map((hg) => (
        <tr key={hg.id}>
          {hg.headers.map((header) => {
            const canSort = header.column.getCanSort();
            const sorted = header.column.getIsSorted();
            const pinned = header.column.getIsPinned();
            const leftOffset =
              pinned === "left" ? header.column.getStart("left") : undefined;
            return (
              <th
                key={header.id}
                style={{ width: header.getSize(), left: leftOffset }}
                className={cn(
                  "relative select-none px-3 py-2.5 text-left text-xs font-semibold text-text-muted",
                  pinned && "sticky z-30 bg-surface-elevated",
                )}
              >
                {header.isPlaceholder ? null : canSort ? (
                  <button
                    type="button"
                    onClick={header.column.getToggleSortingHandler()}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-text-primary"
                  >
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                    {sorted === "asc" ? (
                      <ArrowUp className="h-3 w-3 text-accent" />
                    ) : sorted === "desc" ? (
                      <ArrowDown className="h-3 w-3 text-accent" />
                    ) : (
                      <ChevronsExpandVertical className="h-3 w-3 opacity-45" />
                    )}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1">
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                  </div>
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
