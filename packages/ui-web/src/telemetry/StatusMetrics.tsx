import { cn } from "../foundation/cn";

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
