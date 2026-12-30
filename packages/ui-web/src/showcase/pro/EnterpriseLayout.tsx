import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";
import { ProgressBar, type ProgressTone } from "../../primitives/Progress";
import { TrendChip } from "../effects/TrendChip";

export type KpiTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "destructive";

const kpiIconTone: Record<KpiTone, string> = {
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
      <div className="flex min-w-0 items-center gap-2">
        {icon ? (
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-control",
              kpiIconTone[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
        <span className="leading-snug text-body font-medium text-text-secondary">
          {title}
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-2 @[220px]:flex-row @[220px]:items-end @[220px]:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2">
            <p
              title={String(value)}
              className="truncate text-[clamp(1.125rem,8cqw,1.5rem)] leading-7 font-semibold tracking-[-0.03em] tabular-nums text-text-primary"
            >
              {value}
            </p>
            {trend ? (
              <TrendChip
                value={trend.value}
                {...(trend.direction ? { direction: trend.direction } : {})}
                className="shrink-0"
              />
            ) : null}
          </div>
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
            aria-label={title}
          />
        </div>
      ) : null}
    </div>
  );
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  tabs,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-page font-semibold tracking-[-0.02em] text-text-primary">
              {title}
            </h1>
            {badge}
          </div>
          {description ? (
            <p className="mt-1.5 text-body text-text-secondary">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 max-md:w-full max-md:[&>*]:flex-1">
            {actions}
          </div>
        ) : null}
      </div>
      {tabs ? <div>{tabs}</div> : null}
    </div>
  );
}

export function SettingRow({
  title,
  titleId,
  description,
  children,
  className,
}: {
  title: string;
  titleId?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 py-4 md:grid-cols-[260px_1fr] md:items-start md:gap-6",
        className,
      )}
    >
      <div className="min-w-0">
        <p id={titleId} className="text-body font-medium text-text-primary">
          {title}
        </p>
        {description ? (
          <p className="mt-0.5 text-meta leading-relaxed text-text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export interface MetricStripItem {
  label: string;
  value: string | number;
  detail?: string;
  icon?: ReactNode;
}

export function MetricStrip({
  items,
  className,
}: {
  items: readonly MetricStripItem[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(175px,1fr))] gap-px overflow-hidden tactile-card bg-border-hairline",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="min-w-0 bg-surface-elevated px-5 py-3.5"
        >
          <div className="flex items-center gap-1.5 text-meta font-medium text-text-muted">
            {item.icon ? (
              <span className="shrink-0 opacity-80">{item.icon}</span>
            ) : null}
            <span className="truncate">{item.label}</span>
          </div>
          <p className="mt-1 truncate text-[20px] leading-7 font-semibold tracking-tight tabular-nums text-text-primary">
            {item.value}
          </p>
          {item.detail ? (
            <p className="mt-0.5 truncate text-meta text-text-secondary">
              {item.detail}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
