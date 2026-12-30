import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "destructive";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-surface-secondary text-text-secondary border-border-hairline",
  accent: "bg-accent-soft text-text-primary border-accent/25",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  destructive: "bg-destructive-soft text-destructive border-destructive/20",
};

const dotStyles: Record<BadgeTone, string> = {
  neutral: "bg-text-muted",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex min-h-5 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-meta font-medium leading-none",
        toneStyles[tone],
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotStyles[tone])}
        />
      ) : null}
      {children}
    </span>
  );
}

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  active: "success",
  approved: "success",
  delivered: "success",
  verified: "success",
  low: "neutral",
  info: "neutral",
  pending: "warning",
  in_review: "warning",
  warning: "warning",
  medium: "warning",
  suspended: "destructive",
  rejected: "destructive",
  failed: "destructive",
  critical: "destructive",
  high: "destructive",
  changes_requested: "warning",
};

export function StatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toLowerCase();
  const tone: BadgeTone = STATUS_TONE_MAP[normalized] ?? "neutral";
  const label = normalized.replace(/_/g, " ");
  const formatted = label.charAt(0).toUpperCase() + label.slice(1);
  return (
    <Badge tone={tone} dot className={className}>
      {formatted}
    </Badge>
  );
}
