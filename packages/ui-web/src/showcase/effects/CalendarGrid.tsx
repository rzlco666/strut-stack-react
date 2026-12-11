import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";

export interface CalendarGridProps {
  value?: string | undefined;
  onChange: (isoDate: string) => void;
  className?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

export function CalendarGrid({
  value,
  onChange,
  className,
}: CalendarGridProps) {
  const initial = value ? new Date(`${value}T00:00:00`) : new Date();
  const [cursor, setCursor] = useState(
    new Date(initial.getFullYear(), initial.getMonth(), 1),
  );

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: { key: string; day: number | null; iso?: string }[] = [
    ...Array.from({ length: firstDay }, (_, i) => ({
      key: `pad-${i}`,
      day: null,
    })),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      return { key: iso, day: d, iso };
    }),
  ];

  return (
    <div
      className={cn(
        "w-full max-w-[280px] rounded-card border border-border-hairline bg-surface-elevated p-3",
        className,
      )}
    >
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setCursor(new Date(year, month - 1, 1))}
          className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-meta font-semibold text-text-primary">
          {MONTH_FMT.format(cursor)}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setCursor(new Date(year, month + 1, 1))}
          className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] text-text-muted">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
        {cells.map((c) =>
          c.day === null ? (
            <span key={c.key} />
          ) : (
            <button
              key={c.key}
              type="button"
              onClick={() => c.iso && onChange(c.iso)}
              className={cn(
                "h-7 rounded-control font-mono text-[11px] tabular-nums transition-colors",
                value === c.iso
                  ? "bg-primary-bg text-primary-fg"
                  : "text-text-primary hover:bg-surface-secondary",
              )}
            >
              {c.day}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
