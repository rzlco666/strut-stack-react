import { cn } from "../../foundation/cn";

export interface StatRingProps {
  value: number;
  size?: number;
  label?: string;
  tone?: "accent" | "success" | "warning" | "destructive";
  className?: string;
}

const STROKE_TONE = {
  accent: "stroke-accent",
  success: "stroke-success",
  warning: "stroke-warning",
  destructive: "stroke-destructive",
} as const;

export function StatRing({
  value,
  size = 64,
  label,
  tone = "accent",
  className,
}: StatRingProps) {
  const pct = Math.max(0, Math.min(100, value));
  const r = 24;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className={cn("inline-flex flex-col items-center gap-1", className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 60 60"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            strokeWidth="5"
            className="stroke-surface-tertiary"
          />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className={cn("transition-all duration-300", STROKE_TONE[tone])}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold tabular-nums text-text-primary">
          {Math.round(pct)}%
        </span>
      </div>
      {label ? (
        <span className="text-[11px] text-text-muted">{label}</span>
      ) : null}
    </div>
  );
}
