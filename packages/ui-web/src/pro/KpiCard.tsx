import { type ReactNode, useId } from "react";
import { cn } from "../foundation/cn";
import { ProgressBar, type ProgressTone } from "../primitives/Progress";
import { TrendChip } from "../primitives/TrendChip";

export type KpiTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "destructive";

const iconTone: Record<KpiTone, string> = {
  neutral: "bg-surface-secondary text-text-secondary border-border-hairline",
  accent: "bg-accent-soft text-accent border-accent/20",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  destructive: "bg-destructive-soft text-destructive border-destructive/20",
};

const sparkStroke: Record<KpiTone, string> = {
  neutral: "var(--strut-text-muted)",
  accent: "var(--strut-chart-1)",
  success: "var(--strut-chart-2)",
  warning: "var(--strut-chart-3)",
  destructive: "var(--strut-chart-5)",
};

export interface KpiCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  tone?: KpiTone;
  trend?: { value: string; direction?: "up" | "down" | "neutral" };
  progress?: { value: number; max?: number; tone?: ProgressTone };
  sparkline?: number[];
  footer?: string;
  className?: string;
}

function buildSparkPath(values: number[], w: number, h: number) {
  if (values.length < 2) return { line: "", area: "" };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 8);
    return [x, y] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return { line, area };
}

export function KpiCard({
  title,
  value,
  icon,
  tone = "neutral",
  trend,
  progress,
  sparkline,
  footer,
  className,
}: KpiCardProps) {
  const gradId = useId();
  const stroke = sparkStroke[tone];
  const spark = sparkline ? buildSparkPath(sparkline, 120, 34) : null;

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-2xl border border-border-hairline bg-surface-elevated p-4 strut-surface-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon ? (
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                iconTone[tone],
              )}
            >
              {icon}
            </span>
          ) : null}
          <span className="truncate text-xs font-medium text-text-muted">
            {title}
          </span>
        </div>
        {trend ? (
          <TrendChip value={trend.value} direction={trend.direction} />
        ) : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-semibold tracking-tight tabular-nums text-text-primary sm:text-2xl">
            {value}
          </p>
          {footer ? (
            <p className="mt-1 truncate text-[11px] text-text-muted">
              {footer}
            </p>
          ) : null}
        </div>
        {spark?.line ? (
          <svg
            viewBox="0 0 120 34"
            className="h-8 w-24 shrink-0 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
                <stop offset="100%" stopColor={stroke} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={spark.area} fill={`url(#${gradId})`} />
            <path
              d={spark.line}
              fill="none"
              stroke={stroke}
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </div>

      {progress ? (
        <div className="mt-3">
          <ProgressBar
            value={progress.value}
            max={progress.max}
            tone={progress.tone ?? (tone === "neutral" ? "accent" : tone)}
            size="sm"
          />
        </div>
      ) : null}
    </div>
  );
}
