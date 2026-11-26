import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";

export interface DataTableBulkBarProps {
  selectedCount: number;
  label?: string;
  children: ReactNode;
}

export function DataTableBulkBar({
  selectedCount,
  label,
  children,
}: DataTableBulkBarProps) {
  if (selectedCount === 0) return null;

  return (
    <m.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={springs.snappy}
      className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 strut-glass rounded-full border border-black/10 dark:border-white/15 px-4 py-2 shadow-2xl"
    >
      <span className="text-xs font-semibold text-text-primary tabular-nums">
        {label ?? `${selectedCount} selected`}
      </span>
      <div className="h-4 w-px bg-border-hairline" />
      <div className="flex items-center gap-1.5">{children}</div>
    </m.div>
  );
}
