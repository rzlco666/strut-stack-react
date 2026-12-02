import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { type ReactNode, useState } from "react";
import { cn } from "../foundation/cn";

export type StatusIslandTone = "idle" | "active" | "success" | "warning";

export interface StatusIslandProps {
  tone?: StatusIslandTone;
  title: string;
  detail?: string;
  action?: ReactNode;
  className?: string;
}

const TONE_DOT: Record<StatusIslandTone, string> = {
  idle: "bg-text-muted",
  active: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
};

export function StatusIsland({
  tone = "active",
  title,
  detail,
  action,
  className,
}: StatusIslandProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <m.div
      layout
      transition={springs.snappy}
      className={cn(
        "inline-flex max-w-full flex-col overflow-hidden rounded-full glass-pill px-3 py-1.5 text-meta text-text-primary",
        expanded && "rounded-panel px-4 py-2.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex min-w-0 items-center gap-2 text-left focus-visible:outline-none"
      >
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            TONE_DOT[tone],
            tone === "active" && "animate-pulse motion-reduce:animate-none",
          )}
        />
        <span className="truncate font-medium">{title}</span>
      </button>
      {expanded && (detail || action) ? (
        <div className="mt-2 flex items-center justify-between gap-3 border-t border-border-hairline pt-2">
          {detail ? (
            <span className="text-meta text-text-secondary">{detail}</span>
          ) : null}
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
    </m.div>
  );
}
