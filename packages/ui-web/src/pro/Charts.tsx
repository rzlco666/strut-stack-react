import { useId, useState } from "react";
import { cn } from "../foundation/cn";

export interface ChartDatum {
  label: string;
  value: number;
  tone?: string;
}

const CHART_COLORS = [
  "var(--strut-chart-1)",
  "var(--strut-chart-2)",
  "var(--strut-chart-3)",
  "var(--strut-chart-4)",
  "var(--strut-chart-5)",
] as const;

export function CapsuleBarChart({
  data,
  height = 180,
  className,
}: {
  data: ChartDatum[];
  height?: number;
  className?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className={cn("space-y-3", className)}>
      <div
        className="relative flex items-end justify-between gap-3 pt-4"
        style={{ height }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between"
        >
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="w-full border-b border-dashed border-border-hairline/70"
            />
          ))}
        </div>

        <ul className="relative z-10 flex h-full w-full items-end justify-between gap-3 m-0 p-0">
          {data.map((item, idx) => {
            const pct = Math.max(6, Math.round((item.value / max) * 100));
            const color = item.tone ?? CHART_COLORS[idx % CHART_COLORS.length];
            const isHovered = hovered === idx;
            return (
              <li
                key={item.label}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className="relative flex h-full flex-1 list-none flex-col items-center justify-end gap-2"
              >
                <span
                  className={cn(
                    "inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-medium tabular-nums transition-colors",
                    isHovered
                      ? "bg-overlay text-text-primary border border-border-strong"
                      : "text-text-muted",
                  )}
                >
                  {item.value}
                </span>
                <div className="flex w-full max-w-8 flex-1 items-end justify-center">
                  <div
                    className="w-full rounded-full transition-[height,opacity] duration-300 ease-out"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: color,
                      opacity: hovered === null || isHovered ? 1 : 0.45,
                    }}
                  />
                </div>
                <span className="truncate text-[11px] text-text-muted">
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function AreaSparkChart({
  data,
  height = 140,
  className,
}: {
  data: ChartDatum[];
  height?: number;
  className?: string;
}) {
  const gradId = useId();
  const w = 320;
  const h = height - 24;
  const max = Math.max(1, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  const pts = data.map((d, i) => {
    const x = data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w;
    const y = h - 8 - ((d.value - min) / span) * (h - 16);
    return [x, y] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = pts.length > 0 ? `${line} L${w},${h} L0,${h} Z` : "";

  return (
    <div className={cn("space-y-2", className)}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="w-full overflow-visible"
        style={{ height: h }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--strut-chart-1)"
              stopOpacity="0.28"
            />
            <stop
              offset="100%"
              stopColor="var(--strut-chart-1)"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={r}
            x1={0}
            x2={w}
            y1={h * r}
            y2={h * r}
            stroke="var(--strut-border-hairline)"
            strokeDasharray="3 3"
          />
        ))}
        {area ? <path d={area} fill={`url(#${gradId})`} /> : null}
        {line ? (
          <path
            d={line}
            fill="none"
            stroke="var(--strut-chart-1)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
      <div className="flex items-center justify-between text-[11px] text-text-muted">
        {data.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

export function DonutChart({
  data,
  centerLabel,
  className,
}: {
  data: ChartDatum[];
  centerLabel?: string;
  className?: string;
}) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={cn("flex flex-wrap items-center gap-5", className)}>
      <div className="relative h-28 w-28 shrink-0">
        <svg
          viewBox="0 0 112 112"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="56"
            cy="56"
            r={radius}
            fill="none"
            stroke="var(--strut-surface-secondary)"
            strokeWidth="12"
          />
          {data.map((item, idx) => {
            const share = total > 0 ? item.value / total : 0;
            const dash = share * circ;
            const currentOffset = offset;
            offset += dash;
            return (
              <circle
                key={item.label}
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={item.tone ?? CHART_COLORS[idx % CHART_COLORS.length]}
                strokeWidth="12"
                strokeDasharray={`${dash} ${circ - dash}`}
                strokeDashoffset={-currentOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-semibold tabular-nums text-text-primary">
            {total}
          </span>
          {centerLabel ? (
            <span className="text-[10px] text-text-muted">{centerLabel}</span>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {data.map((item, idx) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="flex items-center gap-2 truncate text-text-secondary">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      item.tone ?? CHART_COLORS[idx % CHART_COLORS.length],
                  }}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-text-muted">
                {item.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBarList({
  data,
  className,
}: {
  data: ChartDatum[];
  className?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={cn("space-y-3", className)}>
      {data.map((item, idx) => {
        const pct = Math.round((item.value / max) * 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-text-secondary">
                {item.label}
              </span>
              <span className="tabular-nums text-text-muted">{item.value}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${pct}%`,
                  backgroundColor:
                    item.tone ?? CHART_COLORS[idx % CHART_COLORS.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
