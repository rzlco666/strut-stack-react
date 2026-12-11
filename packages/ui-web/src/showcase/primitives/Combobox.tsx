import { Check, ChevronDown, Magnifier } from "@gravity-ui/icons";
import { type KeyboardEvent, useState } from "react";
import { cn } from "../../foundation/cn";
import { Popover } from "../../primitives/Popover";
import type { SelectOption } from "../../primitives/Select";

export interface ComboboxProps {
  options: SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function Combobox({
  options,
  value,
  onValueChange,
  placeholder = "Select option...",
  searchPlaceholder = "Search...",
  emptyLabel = "No results found",
  disabled,
  className,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.label.toLowerCase().includes(q))
    : options;

  const choose = (opt: SelectOption) => {
    onValueChange(opt.value);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIdx];
      if (target) choose(target);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(next);
      }}
      className="w-[var(--anchor-width)] min-w-56 p-1.5"
      trigger={
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "inline-flex h-9 max-md:h-11 w-full items-center justify-between gap-2 rounded-control border border-border-hairline bg-field px-3 text-body max-md:text-base text-text-primary shadow-[var(--strut-shadow-well)] transition-[background-color,border-color,box-shadow] duration-150 hover:border-border-strong focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            className,
          )}
        >
          <span className="truncate">
            {selected?.label ?? (
              <span className="text-text-muted">{placeholder}</span>
            )}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        </button>
      }
    >
      <div className="flex items-center gap-2 border-b border-border-hairline px-2 pb-1.5">
        <Magnifier className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={searchPlaceholder}
          className="h-7 w-full bg-transparent text-body text-text-primary placeholder:text-text-muted outline-none"
        />
      </div>
      <div className="mt-1 max-h-52 overflow-y-auto space-y-0.5 strut-scrollbar">
        {filtered.length === 0 ? (
          <p className="py-4 text-center text-meta text-text-muted">
            {emptyLabel}
          </p>
        ) : (
          filtered.map((opt, idx) => (
            <button
              key={opt.value}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => choose(opt)}
              className={cn(
                "flex h-8 w-full items-center justify-between gap-2 rounded-control px-2 text-left text-body transition-colors",
                idx === activeIdx
                  ? "bg-surface-secondary text-text-primary"
                  : "text-text-secondary hover:bg-surface-secondary/60",
              )}
            >
              <span className="truncate">{opt.label}</span>
              {opt.value === value ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
              ) : null}
            </button>
          ))
        )}
      </div>
    </Popover>
  );
}
