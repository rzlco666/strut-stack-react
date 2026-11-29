import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Magnifier, Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { cn } from "../foundation/cn";
import { Kbd } from "./Kbd";

export interface CommandItem {
  id: string;
  label: string;
  group?: string;
  keywords?: string;
  icon?: ReactNode;
  shortcut?: string;
  description?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  items: CommandItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string | undefined;
  emptyLabel?: string | undefined;
  disableGlobalShortcut?: boolean | undefined;
}

export function CommandPalette({
  items,
  open: controlledOpen,
  onOpenChange,
  placeholder = "Type a command or search...",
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

  const groups = Array.from(
    filtered.reduce((map, item, idx) => {
      const key = item.group ?? "General";
      const list = map.get(key) ?? [];
      list.push({ item, idx });
      map.set(key, list);
      return map;
    }, new Map<string, { item: CommandItem; idx: number }[]>()),
  );

  return (
    <BaseDialog.Root open={open} onOpenChange={setOpen}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ opacity: 0, scale: 0.98, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={springs.snappy}
            />
          }
          className="fixed left-1/2 top-[16vh] z-50 flex w-[calc(100vw-2rem)] max-w-[560px] -translate-x-1/2 flex-col overflow-hidden strut-overlay"
        >
          <BaseDialog.Title className="sr-only">
            Command palette
          </BaseDialog.Title>
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-border-hairline px-4">
            <Magnifier className="h-4 w-4 shrink-0 text-text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="flex-1 bg-transparent text-[14px] text-text-primary placeholder:text-text-muted outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                }}
                aria-label="Clear search"
                className="rounded-control p-1 text-text-muted hover:text-text-primary"
              >
                <Xmark className="h-3.5 w-3.5" />
              </button>
            ) : null}
            <BaseDialog.Close aria-label="Close">
              <Kbd>Esc</Kbd>
            </BaseDialog.Close>
          </div>

          <div className="max-h-[340px] overflow-y-auto p-2 strut-scrollbar">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-body text-text-muted">
                {emptyLabel}
              </p>
            ) : (
              groups.map(([groupName, entries]) => (
                <div key={groupName} className="mb-1.5 last:mb-0">
                  <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-text-muted">
                    {groupName}
                  </p>
                  {entries.map(({ item, idx }) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => selectItem(item)}
                        className={cn(
                          "flex h-9 w-full items-center justify-between gap-2 rounded-control px-2.5 text-left text-body transition-colors",
                          active
                            ? "bg-surface-secondary text-text-primary"
                            : "text-text-secondary hover:bg-surface-secondary/60",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {item.icon ? (
                            <span
                              className={cn(
                                "shrink-0",
                                active ? "text-accent" : "text-text-muted",
                              )}
                            >
                              {item.icon}
                            </span>
                          ) : null}
                          <span className="truncate font-medium">
                            {item.label}
                          </span>
                        </span>
                        {item.shortcut ? (
                          <Kbd>{item.shortcut}</Kbd>
                        ) : active ? (
                          <span className="text-[11px] text-text-muted">↵</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between border-t border-border-hairline bg-surface-secondary/40 px-4 py-2 text-[11px] text-text-muted">
            <span>↑↓ Navigate · ↵ Open</span>
            <span>Esc Close</span>
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
