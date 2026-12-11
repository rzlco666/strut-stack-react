import { cn } from "../../foundation/cn";

export interface LogLineProps {
  timestamp: string;
  level: "info" | "warn" | "error" | "debug";
  message: string;
  source?: string;
  className?: string;
}

const LOG_LEVEL_TONES: Record<LogLineProps["level"], string> = {
  info: "text-info",
  warn: "text-warning",
  error: "text-destructive",
  debug: "text-text-muted",
};

export function LogLine({
  timestamp,
  level,
  message,
  source,
  className,
}: LogLineProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-baseline gap-2 rounded-control border border-border-hairline bg-surface-secondary/50 px-3 py-1.5 font-mono text-[12px]",
        className,
      )}
    >
      <span className="shrink-0 text-text-muted tabular-nums">{timestamp}</span>
      <span
        className={cn(
          "shrink-0 font-semibold uppercase",
          LOG_LEVEL_TONES[level],
        )}
      >
        {level}
      </span>
      {source ? <span className="shrink-0 text-accent">[{source}]</span> : null}
      <span className="min-w-0 flex-1 break-words text-text-primary">
        {message}
      </span>
    </div>
  );
}

export interface HealthService {
  id: string;
  name: string;
  status: "healthy" | "degraded" | "down";
  latencyMs?: number;
}

export interface HealthGridProps {
  services: readonly HealthService[];
  className?: string;
}

const HEALTH_DOT: Record<HealthService["status"], string> = {
  healthy: "bg-success",
  degraded: "bg-warning",
  down: "bg-destructive",
};

export function HealthGrid({ services, className }: HealthGridProps) {
  return (
    <div className={cn("grid gap-2 @sm:grid-cols-2", className)}>
      {services.map((svc) => (
        <div
          key={svc.id}
          className="flex items-center justify-between gap-2 rounded-card border border-border-hairline bg-surface-elevated px-3 py-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                HEALTH_DOT[svc.status],
              )}
            />
            <span className="truncate text-meta font-medium text-text-primary">
              {svc.name}
            </span>
          </div>
          {svc.latencyMs !== undefined ? (
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-text-muted">
              {svc.latencyMs}ms
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export interface MetricDeltaProps {
  label: string;
  previous: string;
  current: string;
  deltaPercent: number;
  className?: string;
}

export function MetricDelta({
  label,
  previous,
  current,
  deltaPercent,
  className,
}: MetricDeltaProps) {
  const positive = deltaPercent >= 0;
  return (
    <div
      className={cn(
        "rounded-card border border-border-hairline bg-surface-elevated p-3",
        className,
      )}
    >
      <p className="text-meta text-text-muted">{label}</p>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="font-mono text-title font-semibold tabular-nums text-text-primary">
          {current}
        </span>
        <span
          className={cn(
            "font-mono text-meta font-medium tabular-nums",
            positive ? "text-success" : "text-destructive",
          )}
        >
          {positive ? "+" : ""}
          {deltaPercent}%
        </span>
      </div>
      <p className="mt-0.5 font-mono text-[11px] text-text-muted">
        Prev: {previous}
      </p>
    </div>
  );
}

export interface HeatmapCell {
  id: string;
  level: 0 | 1 | 2 | 3 | 4;
  label?: string;
}

export interface HeatmapRowProps {
  cells: readonly HeatmapCell[];
  label?: string;
  className?: string;
}

const HEATMAP_TONES: Record<HeatmapCell["level"], string> = {
  0: "bg-surface-secondary",
  1: "bg-accent/20",
  2: "bg-accent/45",
  3: "bg-accent/70",
  4: "bg-accent",
};

export function HeatmapRow({ cells, label, className }: HeatmapRowProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {label ? (
        <span className="w-14 shrink-0 font-mono text-[11px] text-text-muted">
          {label}
        </span>
      ) : null}
      <div className="flex flex-wrap gap-1">
        {cells.map((cell) => (
          <span
            key={cell.id}
            title={cell.label ?? `${cell.id}: level ${cell.level}`}
            className={cn("h-3.5 w-3.5 rounded-xs", HEATMAP_TONES[cell.level])}
          />
        ))}
      </div>
    </div>
  );
}

export interface AuditRowProps {
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  status?: "success" | "warning" | "destructive";
  className?: string;
}

const AUDIT_DOT: Record<NonNullable<AuditRowProps["status"]>, string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

export function AuditRow({
  actor,
  action,
  target,
  timestamp,
  status = "success",
  className,
}: AuditRowProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-hairline bg-surface-elevated px-3.5 py-2.5 text-meta",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn("h-2 w-2 shrink-0 rounded-full", AUDIT_DOT[status])}
        />
        <span className="font-medium text-text-primary">{actor}</span>
        <span className="text-text-secondary">{action}</span>
        <span className="truncate font-mono text-accent">{target}</span>
      </div>
      <span className="shrink-0 font-mono text-[11px] text-text-muted">
        {timestamp}
      </span>
    </div>
  );
}

export interface UptimeDay {
  id: string;
  status: "up" | "degraded" | "down";
  label?: string;
}

export interface UptimeStripProps {
  days: readonly UptimeDay[];
  uptimePercent?: string;
  className?: string;
}

const UPTIME_TONES: Record<UptimeDay["status"], string> = {
  up: "bg-success",
  degraded: "bg-warning",
  down: "bg-destructive",
};

export function UptimeStrip({
  days,
  uptimePercent,
  className,
}: UptimeStripProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between text-meta">
        <span className="font-medium text-text-secondary">30-day uptime</span>
        {uptimePercent ? (
          <span className="font-mono tabular-nums text-success">
            {uptimePercent}
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        {days.map((d) => (
          <span
            key={d.id}
            title={d.label ?? `${d.id}: ${d.status}`}
            className={cn(
              "h-6 flex-1 rounded-xs transition-opacity hover:opacity-80",
              UPTIME_TONES[d.status],
            )}
          />
        ))}
      </div>
    </div>
  );
}

export interface LatencyBadgeProps {
  ms: number;
  label?: string;
  className?: string;
}

export function LatencyBadge({ ms, label, className }: LatencyBadgeProps) {
  const tone =
    ms < 80
      ? "border-success/25 bg-success-soft text-success"
      : ms < 250
        ? "border-warning/25 bg-warning-soft text-warning"
        : "border-destructive/25 bg-destructive-soft text-destructive";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums",
        tone,
        className,
      )}
    >
      {label ? <span className="text-text-secondary">{label}</span> : null}
      <span>{ms}ms</span>
    </span>
  );
}

export interface QuotaMeterProps {
  label: string;
  used: number;
  limit: number;
  unit?: string;
  resetLabel?: string;
  className?: string;
}

export function QuotaMeter({
  label,
  used,
  limit,
  unit = "",
  resetLabel,
  className,
}: QuotaMeterProps) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const barTone =
    pct >= 90 ? "bg-destructive" : pct >= 75 ? "bg-warning" : "bg-accent";

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-meta">
        <span className="font-medium text-text-primary">{label}</span>
        <span className="font-mono tabular-nums text-text-secondary">
          {used}
          {unit} / {limit}
          {unit} ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
        <div
          className={cn("h-full rounded-full transition-all", barTone)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {resetLabel ? (
        <p className="text-[11px] text-text-muted">{resetLabel}</p>
      ) : null}
    </div>
  );
}

export interface PulseDotProps {
  tone?: "success" | "warning" | "destructive" | "accent";
  label?: string;
  className?: string;
}

const PULSE_DOT_TONES: Record<NonNullable<PulseDotProps["tone"]>, string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  accent: "bg-accent",
};

export function PulseDot({
  tone = "success",
  label,
  className,
}: PulseDotProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-meta text-text-secondary",
        className,
      )}
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span
          className={cn(
            "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60",
            PULSE_DOT_TONES[tone],
          )}
        />
        <span
          className={cn(
            "relative inline-flex h-2.5 w-2.5 rounded-full",
            PULSE_DOT_TONES[tone],
          )}
        />
      </span>
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export interface SeverityPillProps {
  level: "p0" | "p1" | "p2" | "p3" | "info";
  className?: string;
}

const SEVERITY_STYLES: Record<SeverityPillProps["level"], string> = {
  p0: "border-destructive/30 bg-destructive-soft text-destructive",
  p1: "border-warning/30 bg-warning-soft text-warning",
  p2: "border-accent/30 bg-accent-soft text-accent",
  p3: "border-border-hairline bg-surface-secondary text-text-secondary",
  info: "border-info/30 bg-info-soft text-info",
};

export function SeverityPill({ level, className }: SeverityPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase",
        SEVERITY_STYLES[level],
        className,
      )}
    >
      {level}
    </span>
  );
}
