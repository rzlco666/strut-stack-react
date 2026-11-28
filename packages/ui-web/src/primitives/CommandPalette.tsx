import { type KeyboardEvent, useEffect, useState } from "react";
import { cn } from "../foundation/cn";
import { Dialog } from "./Dialog";
import { SearchInput } from "./SearchInput";

export interface CommandItem {
  id: string;
  label: string;
  group?: string;
  keywords?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  items: CommandItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  emptyLabel?: string;
  disableGlobalShortcut?: boolean;
}

export function CommandPalette({
  items,
  open: controlledOpen,
  onOpenChange,
  placeholder = "Type a command or search…",
  emptyLabel = "No matching commands",
  disableGlobalShortcut = false,
}: CommandPaletteProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  useEffect(() => {
    if (disableGlobalShortcut) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen, disableGlobalShortcut]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          (i.group?.toLowerCase().includes(q) ?? false) ||
          (i.keywords?.toLowerCase().includes(q) ?? false),
      )
    : items;

  const handleSearchChange = (next: string) => {
    setQuery(next);
    setActiveIndex(0);
  };

  const selectItem = (item: CommandItem) => {
    item.onSelect();
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filtered[activeIndex];
      if (chosen) selectItem(chosen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen} className="max-w-lg p-4">
      <div>
        <SearchInput
          value={query}
          onChange={handleSearchChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus
        />
        <div className="mt-3 max-h-72 overflow-y-auto space-y-0.5 strut-scrollbar">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-text-muted">
              {emptyLabel}
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectItem(item)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors",
                  idx === activeIndex
                    ? "bg-surface-secondary text-text-primary"
                    : "text-text-secondary hover:bg-surface-secondary/60",
                )}
              >
                <span>{item.label}</span>
                {item.group ? (
                  <span className="text-[11px] text-text-muted">
                    {item.group}
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}
