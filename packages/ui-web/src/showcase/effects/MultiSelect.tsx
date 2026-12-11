import { Check, ChevronDown, Magnifier, Xmark } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";
import { Badge } from "../../primitives/Badge";
import { Popover } from "../../primitives/Popover";
import type { SelectOption } from "../../primitives/Select";

export interface MultiSelectProps {
  options: SelectOption[];
  values: string[];
  onValuesChange: (values: string[]) => void;
  placeholder?: string;
  maxVisible?: number;
  disabled?: boolean;
  className?: string;
}

export function MultiSelect({
  options,
  values,
  onValuesChange,
  placeholder = "Select items...",
  maxVisible = 2,
  disabled,
  className,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.label.toLowerCase().includes(q))
    : options;

  const toggle = (val: string) => {
    onValuesChange(
      values.includes(val) ? values.filter((v) => v !== val) : [...values, val],
    );
  };

  const selectedOptions = options.filter((o) => values.includes(o.value));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(next);
      }}
      className="w-[var(--anchor-width)] min-w-60 p-1.5"
      trigger={
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "inline-flex min-h-9 max-md:min-h-11 w-full items-center justify-between gap-2 rounded-control border border-border-hairline bg-field px-2.5 py-1 text-body text-text-primary shadow-[var(--strut-shadow-well)] transition-[background-color,border-color,box-shadow] duration-150 hover:border-border-strong focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            className,
          )}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-1 overflow-hidden">
            {selectedOptions.length === 0 ? (
              <span className="px-0.5 text-text-muted">{placeholder}</span>
            ) : (
              <>
                {selectedOptions.slice(0, maxVisible).map((opt) => (
                  <Badge key={opt.value} tone="accent" className="max-w-full">
                    <span className="truncate">{opt.label}</span>
                  </Badge>
                ))}
                {selectedOptions.length > maxVisible ? (
                  <Badge tone="neutral">
                    +{selectedOptions.length - maxVisible}
                  </Badge>
                ) : null}
              </>
            )}
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        </button>
      }
    >
      <div className="flex items-center gap-2 border-b border-border-hairline px-2 pb-1.5">
        <Magnifier className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter..."
          className="h-7 w-full bg-transparent text-body text-text-primary placeholder:text-text-muted outline-none"
        />
        {values.length > 0 ? (
          <button
            type="button"
            onClick={() => onValuesChange([])}
            aria-label="Clear selection"
            className="rounded-control p-0.5 text-text-muted hover:text-text-primary"
          >
            <Xmark className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      <div className="mt-1 max-h-52 overflow-y-auto space-y-0.5 strut-scrollbar">
        {filtered.map((opt) => {
          const checked = values.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className="flex h-8 w-full items-center justify-between gap-2 rounded-control px-2 text-left text-body text-text-primary transition-colors hover:bg-surface-secondary"
            >
              <span className="truncate">{opt.label}</span>
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border",
                  checked
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border-strong bg-field",
                )}
              >
                {checked ? <Check className="h-3 w-3" /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
