import { CirclePlus } from "@gravity-ui/icons";
import { Badge } from "../primitives/Badge";
import { Button } from "../primitives/Button";
import { Checkbox } from "../primitives/Checkbox";
import { Popover } from "../primitives/Popover";
import type { FacetOption } from "./types";

export interface FacetedFilterProps {
  title: string;
  options: FacetOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export function FacetedFilter({
  title,
  options,
  selected,
  onChange,
}: FacetedFilterProps) {
  const toggle = (val: string) => {
    const next = selected.includes(val)
      ? selected.filter((v) => v !== val)
      : [...selected, val];
    onChange(next);
  };

  return (
    <Popover
      trigger={
        <Button variant="secondary" size="sm" className="gap-1.5 border-dashed">
          <CirclePlus className="h-3.5 w-3.5 text-text-muted" />
          <span>{title}</span>
          {selected.length > 0 ? (
            <Badge tone="accent" className="px-1.5 py-0 text-[10px]">
              {selected.length}
            </Badge>
          ) : null}
        </Button>
      }
      className="w-52 p-2"
    >
      <div className="space-y-1">
        {options.map((opt) => (
          <div
            key={opt.value}
            className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Checkbox
              checked={selected.includes(opt.value)}
              onCheckedChange={() => toggle(opt.value)}
              label={opt.label}
            />
            {opt.count !== undefined ? (
              <span className="text-xs tabular-nums text-text-muted">
                {opt.count}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </Popover>
  );
}
