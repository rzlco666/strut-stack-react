import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface ActionBarProps {
  count: number;
  onClear: () => void;
  children: ReactNode;
  className?: string;
}

export function ActionBar({
  count,
  onClear,
  children,
  className,
}: ActionBarProps) {
  if (count <= 0) return null;

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springs.snappy}
      className={cn(
        "inline-flex flex-wrap items-center gap-2 rounded-panel glass-toolbar px-3 py-2 text-meta",
        className,
      )}
    >
      <span className="font-mono font-semibold tabular-nums text-text-primary">
        {count} selected
      </span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
      >
        <Xmark className="h-3.5 w-3.5" />
      </button>
    </m.div>
  );
}
