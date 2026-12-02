import { ChevronDown } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../foundation/cn";

export interface ThinkingIndicatorProps {
  durationLabel?: string;
  steps: readonly string[];
  active?: boolean;
  className?: string;
}

export function ThinkingIndicator({
  durationLabel = "Thought for 2.4s",
  steps,
  active = false,
  className,
}: ThinkingIndicatorProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn(
        "rounded-card border border-border-hairline bg-surface-secondary/60 text-meta",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-text-secondary hover:text-text-primary"
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "h-2 w-2 rounded-full bg-accent",
              active && "animate-pulse",
            )}
          />
          <span className="font-medium">{durationLabel}</span>
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        <ul className="space-y-1 border-t border-border-hairline px-3 py-2 text-text-muted">
          {steps.map((s) => (
            <li key={s} className="truncate">
              · {s}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
