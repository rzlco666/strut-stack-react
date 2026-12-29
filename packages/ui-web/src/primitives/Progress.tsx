import { cn } from "../foundation/cn";

export type ProgressTone =
  | "accent"
  | "success"
  | "warning"
  | "destructive"
  | "neutral";

const barTone: Record<ProgressTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  neutral: "bg-text-primary",
};

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  size?: "sm" | "md";
  label?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  showValue?: boolean;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  tone = "accent",
  size = "sm",
  label,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  showValue = false,
  className,
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));
  const resolvedAriaLabel = ariaLabelledBy ? undefined : (ariaLabel ?? label);

  return (
    <div className={cn("space-y-1.5", className)}>
      {label || showValue ? (
        <div className="flex items-center justify-between text-xs">
          {label ? (
            <span className="font-medium text-text-secondary">{label}</span>
          ) : (
            <span />
          )}
          {showValue ? (
            <span className="tabular-nums text-text-muted">{pct}%</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-label={resolvedAriaLabel}
        aria-labelledby={ariaLabelledBy}
        className={cn(
          "w-full overflow-hidden rounded-full bg-surface-tertiary",
          size === "sm" ? "h-1.5" : "h-2.5",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out",
            barTone[tone],
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
