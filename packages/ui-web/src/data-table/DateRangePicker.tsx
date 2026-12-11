import { Calendar, ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../foundation/cn";
import {
  addMonths,
  formatIsoDate,
  formatMonthYear,
  getCalendarGrid,
  isSameDay,
  isSameMonth,
  isWithinRange,
  startOfMonth,
  subDays,
} from "../foundation/date-utils";
import { Button } from "../primitives/Button";
import { Popover } from "../primitives/Popover";

export interface DateRangePickerProps {
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  locale?: "en" | "id" | undefined;
  label?: string | undefined;
  onChange: (range: { dateFrom?: string; dateTo?: string }) => void;
}

export function DateRangePicker({
  dateFrom,
  dateTo,
  locale = "en",
  label = "Date range",
  onChange,
}: DateRangePickerProps) {
  const [month, setMonth] = useState(() => new Date());
  const from = dateFrom ? new Date(`${dateFrom}T00:00:00`) : undefined;
  const to = dateTo ? new Date(`${dateTo}T00:00:00`) : undefined;
  const days = getCalendarGrid(month, locale === "id" ? 1 : 0);

  const handleDayClick = (day: Date) => {
    const iso = formatIsoDate(day);
    if (!from || (from && to)) {
      onChange({ dateFrom: iso });
    } else if (day < from) {
      onChange({ dateFrom: iso, dateTo: formatIsoDate(from) });
    } else {
      onChange({ dateFrom: formatIsoDate(from), dateTo: iso });
    }
  };

  const applyPreset = (daysBack: number | "month") => {
    const now = new Date();
    const start =
      daysBack === "month" ? startOfMonth(now) : subDays(now, daysBack);
    onChange({
      dateFrom: formatIsoDate(start),
      dateTo: formatIsoDate(now),
    });
  };

  return (
    <Popover
      trigger={
        <Button variant="secondary" size="sm" className="gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-text-muted" />
          <span>{dateFrom && dateTo ? `${dateFrom} – ${dateTo}` : label}</span>
        </Button>
      }
      className="w-72 p-3"
    >
      <div className="flex flex-wrap gap-1 mb-2">
        <Button size="sm" variant="ghost" onClick={() => applyPreset(7)}>
          7d
        </Button>
        <Button size="sm" variant="ghost" onClick={() => applyPreset(30)}>
          30d
        </Button>
        <Button size="sm" variant="ghost" onClick={() => applyPreset(90)}>
          90d
        </Button>
        <Button size="sm" variant="ghost" onClick={() => applyPreset("month")}>
          {locale === "id" ? "Bulan ini" : "This month"}
        </Button>
      </div>
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-semibold">
          {formatMonthYear(month, locale)}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setMonth((m) => addMonths(m, 1))}
          className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {days.map((d) => {
          const selected =
            (from && isSameDay(d, from)) || (to && isSameDay(d, to));
          const inRange = from && to && isWithinRange(d, from, to);
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => handleDayClick(d)}
              className={cn(
                "h-7 w-7 rounded-lg text-xs transition-colors",
                !isSameMonth(d, month) && "opacity-35",
                selected && "bg-accent text-accent-foreground font-semibold",
                !selected && inRange && "bg-accent-soft text-accent",
                !(selected || inRange) && "hover:bg-surface-secondary",
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
