import { cn } from "../../foundation/cn";
import { Kbd } from "../../primitives/Kbd";

export interface ShortcutGroup {
  title: string;
  items: readonly { keys: readonly string[]; label: string }[];
}

export interface ShortcutListProps {
  groups: readonly ShortcutGroup[];
  className?: string;
}

export function ShortcutList({ groups, className }: ShortcutListProps) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", className)}>
      {groups.map((grp) => (
        <div
          key={grp.title}
          className="space-y-2.5 rounded-card border border-border-hairline bg-surface-elevated p-3.5"
        >
          <p className="text-meta font-semibold text-text-primary">
            {grp.title}
          </p>
          <div className="space-y-1.5">
            {grp.items.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 text-meta text-text-secondary"
              >
                <span className="truncate">{item.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {item.keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
