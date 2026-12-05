import { Magnifier } from "@gravity-ui/icons";
import { NAV_ICON_NAMES, type NavIconName } from "@strut/core";
import { Button, Input, Popover } from "@strut/ui-web";
import { useMemo, useState } from "react";
import { NavIcon } from "../nav-icons";

export interface IconPickerPopoverProps {
  value?: NavIconName;
  onChange: (icon: NavIconName) => void;
  label?: string;
}

export function IconPickerPopover({
  value = "house",
  onChange,
  label = "Choose icon",
}: IconPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ICON_NAMES;
    return NAV_ICON_NAMES.filter((name) => name.includes(q));
  }, [query]);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button type="button" variant="secondary" size="sm" aria-label={label}>
          <NavIcon name={value} className="size-4" />
          <span className="ml-1.5 text-xs">{value}</span>
        </Button>
      }
    >
      <div className="w-64 space-y-2 p-2">
        <div className="relative">
          <Magnifier className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search icons…"
            className="h-8 pl-8 text-xs"
            aria-label="Search icons"
          />
        </div>
        <div className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto">
          {filtered.map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              onClick={() => {
                onChange(name);
                setOpen(false);
              }}
              className={`flex size-8 items-center justify-center rounded-control border transition-colors ${
                value === name
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-transparent text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
              }`}
            >
              <NavIcon name={name} className="size-4" />
            </button>
          ))}
        </div>
      </div>
    </Popover>
  );
}
