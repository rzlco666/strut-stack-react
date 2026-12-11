import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface TimelineItem {
  id: string;
  time: string;
  title: string;
  description?: string;
  tone?: "accent" | "success" | "warning" | "destructive" | "neutral";
  badge?: ReactNode;
  onClick?: () => void;
}

const dotColor: Record<NonNullable<TimelineItem["tone"]>, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  neutral: "bg-text-muted",
};

export function Timeline({
  items,
  className,
}: {
  items: TimelineItem[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      {items.map((item, idx) => {
        const last = idx === items.length - 1;
        const Wrapper = item.onClick ? "button" : "div";
        return (
          <Wrapper
            key={item.id}
            {...(item.onClick
              ? { type: "button" as const, onClick: item.onClick }
              : {})}
            className={cn(
              "flex w-full items-stretch gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
              item.onClick && "cursor-pointer hover:bg-surface-secondary/70",
            )}
          >
            <span className="flex flex-col items-center pt-1.5">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  dotColor[item.tone ?? "neutral"],
                )}
              />
              {!last ? (
                <span className="mt-1 w-px flex-1 min-h-4 bg-border-hairline" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1 pb-1">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="truncate text-[13px] font-medium text-text-primary">
                  {item.title}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-text-muted">
                  {item.time}
                </span>
              </span>
              {item.description ? (
                <span className="mt-0.5 block truncate text-xs text-text-muted">
                  {item.description}
                </span>
              ) : null}
              {item.badge ? (
                <span className="mt-1.5 inline-flex">{item.badge}</span>
              ) : null}
            </span>
          </Wrapper>
        );
      })}
    </div>
  );
}
