import type { ReactNode } from "react";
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
  neutral:
    "border border-border-hairline bg-surface-secondary text-text-secondary",
  accent: "border border-accent/20 bg-accent-soft text-accent",
  success: "border border-success/20 bg-success-soft text-success",
  warning: "border border-warning/20 bg-warning-soft text-warning",
  destructive:
    "border border-destructive/20 bg-destructive-soft text-destructive",
};

export interface KpiCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  tone?: KpiTone;
  trend?: { value: string; direction?: "up" | "down" | "neutral" } | undefined;
  progress?: { value: number; max?: number; tone?: ProgressTone };
  sparkline?: number[];
  footer?: string;
  detail?: string;
  className?: string;
}

function MiniSparkline({ data }: { data: number[] }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * 64;
    const y = 20 - ((v - min) / span) * 16;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg
      width={64}
      height={24}
      viewBox="0 0 64 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <polyline
        points={pts.join(" ")}
        stroke="var(--strut-accent)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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
  detail,
  className,
}: KpiCardProps) {
  const subText = detail ?? footer;
  return (
    <div
      className={cn(
        "@container flex flex-col justify-between overflow-hidden tactile-card p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {icon ? (
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-control",
                iconTone[tone],
              )}
            >
              {icon}
            </span>
          ) : null}
          <span className="truncate text-body font-medium text-text-secondary">
            {title}
          </span>
        </div>
        {trend ? (
          <TrendChip
            value={trend.value}
            {...(trend.direction ? { direction: trend.direction } : {})}
            className="shrink-0"
          />
        ) : null}
      </div>

      <div className="mt-3 flex flex-col gap-2 @[220px]:flex-row @[220px]:items-end @[220px]:justify-between">
        <div className="min-w-0">
          <p
            title={String(value)}
            className="truncate text-[clamp(1.125rem,8cqw,1.5rem)] leading-7 font-semibold tracking-[-0.03em] tabular-nums text-text-primary"
          >
            {value}
          </p>
          {subText ? (
            <p className="mt-1 truncate text-meta text-text-muted">{subText}</p>
          ) : null}
        </div>
        {sparkline && sparkline.length >= 2 ? (
          <MiniSparkline data={sparkline} />
        ) : null}
      </div>

      {progress ? (
        <div className="mt-3">
          <ProgressBar
            value={progress.value}
            {...(progress.max !== undefined ? { max: progress.max } : {})}
            tone={progress.tone ?? (tone === "neutral" ? "accent" : tone)}
            size="sm"
          />
        </div>
      ) : null}
    </div>
  );
}
