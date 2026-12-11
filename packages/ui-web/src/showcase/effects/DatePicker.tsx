import { Calendar, ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";
import {
  addMonths,
  formatIsoDate,
  formatMonthYear,
  formatShortDate,
  getCalendarGrid,
  isSameDay,
  isSameMonth,
} from "../../foundation/date-utils";
import { Button } from "../../primitives/Button";
import { Popover } from "../../primitives/Popover";

export interface DatePickerProps {
  value?: string | undefined;
  onChange: (iso?: string) => void;
  locale?: "en" | "id" | undefined;
  placeholder?: string | undefined;
  disabled?: boolean;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  locale = "en",
  placeholder = "Select date",
  disabled,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() =>
    value ? new Date(`${value}T00:00:00`) : new Date(),
  );
  const selected = value ? new Date(`${value}T00:00:00`) : undefined;
  const days = getCalendarGrid(month, locale === "id" ? 1 : 0);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(next);
      }}
      className="w-72 p-3"
      trigger={
        <Button
          variant="secondary"
          size="md"
          disabled={disabled}
          className={cn("w-full justify-start font-normal", className)}
        >
          <Calendar className="h-4 w-4 text-text-muted" />
          <span className={cn(!value && "text-text-muted")}>
            {selected ? formatShortDate(selected, locale) : placeholder}
          </span>
        </Button>
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-meta font-semibold text-text-primary">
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
      <div className="grid grid-cols-7 gap-1 text-center text-meta">
        {days.map((d) => {
          const isSelected = selected && isSameDay(d, selected);
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => {
                onChange(formatIsoDate(d));
                setOpen(false);
              }}
              className={cn(
                "h-7 w-7 rounded-control text-meta transition-colors",
                !isSameMonth(d, month) && "opacity-35",
                isSelected
                  ? "bg-accent font-semibold text-accent-foreground"
                  : "hover:bg-surface-secondary",
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-border-hairline pt-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onChange(formatIsoDate(new Date()));
            setOpen(false);
          }}
        >
          {locale === "id" ? "Hari ini" : "Today"}
        </Button>
        {value ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
          >
            {locale === "id" ? "Hapus" : "Clear"}
          </Button>
        ) : null}
      </div>
    </Popover>
  );
}
