import { Xmark } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface BannerProps {
  tone?: "accent" | "info" | "warning" | "destructive";
  title: string;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const TONE_STYLE = {
  accent: "border-accent/30 bg-accent-soft text-text-primary",
  info: "border-info/30 bg-info-soft text-text-primary",
  warning: "border-warning/30 bg-warning-soft text-text-primary",
  destructive: "border-destructive/30 bg-destructive-soft text-text-primary",
} as const;

export function Banner({
  tone = "accent",
  title,
  action,
  onDismiss,
  className,
}: BannerProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-card border px-4 py-2.5 text-body",
        TONE_STYLE[tone],
        className,
      )}
    >
      <p className="min-w-0 font-medium">{title}</p>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss banner"
            className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
          >
            <Xmark className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
