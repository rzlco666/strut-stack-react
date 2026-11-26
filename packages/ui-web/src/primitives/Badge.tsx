import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "destructive";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-surface text-text-muted border-border-hairline",
  accent: "bg-accent-soft text-accent border-accent/20",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  destructive: "bg-destructive-soft text-destructive border-destructive/20",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
      {...props}
    />
  );
}

export function StatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const tone: BadgeTone =
    status === "active"
      ? "success"
      : status === "suspended" || status === "critical"
        ? "destructive"
        : status === "high"
          ? "warning"
          : "neutral";
  return (
    <Badge tone={tone} className={cn("capitalize", className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </Badge>
  );
}
