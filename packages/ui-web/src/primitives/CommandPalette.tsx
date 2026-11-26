import { useEffect, useState } from "react";
import { Dialog } from "./Dialog";
import { SearchInput } from "./SearchInput";

export interface CommandItem {
  id: string;
  label: string;
  group?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  items: CommandItem[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
}

export function CommandPalette({
  items,
  open: controlledOpen,
  onOpenChange,
  placeholder = "Type a command or search...",
}: CommandPaletteProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  const filtered = items.filter((i) =>
    i.label.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen} className="max-w-md p-4">
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={placeholder}
        autoFocus
      />
      <div className="mt-3 max-h-64 overflow-y-auto space-y-1">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-muted">
            No matching commands
          </p>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.onSelect();
                setOpen(false);
                setQuery("");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-text-primary hover:bg-black/5 dark:hover:bg-white/10"
            >
              <span>{item.label}</span>
              {item.group ? (
                <span className="text-xs text-text-muted">{item.group}</span>
              ) : null}
            </button>
          ))
        )}
      </div>
    </Dialog>
  );
}
