import { Pin, Sliders } from "@gravity-ui/icons";
import type { Table } from "@tanstack/react-table";
import { Button } from "../primitives/Button";
import { Checkbox } from "../primitives/Checkbox";
import { Popover } from "../primitives/Popover";

export function ColumnControls<TData>({
  table,
  label = "Columns",
}: {
  table: Table<TData>;
  label?: string;
}) {
  return (
    <Popover
      align="end"
      trigger={
        <Button variant="secondary" size="sm" className="gap-1.5">
          <Sliders className="h-3.5 w-3.5 text-text-muted" />
          <span>{label}</span>
        </Button>
      }
      className="w-56 p-2"
    >
      <div className="space-y-1">
        {table
          .getAllLeafColumns()
          .filter((col) => col.getCanHide())
          .map((col) => {
            const pinned = col.getIsPinned();
            return (
              <div
                key={col.id}
                className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Checkbox
                  checked={col.getIsVisible()}
                  onCheckedChange={(v) => col.toggleVisibility(v)}
                  label={col.id}
                />
                {col.getCanPin() ? (
                  <button
                    type="button"
                    aria-label={`Pin ${col.id}`}
                    onClick={() => col.pin(pinned ? false : "left")}
                    className={
                      pinned
                        ? "text-accent p-1"
                        : "text-text-muted hover:text-text-primary p-1"
                    }
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            );
          })}
      </div>
    </Popover>
  );
}
