import { useId, useState } from "react";
import { cn } from "../../foundation/cn";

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

function buildSmoothPath(pts: readonly (readonly [number, number])[]) {
  const first = pts[0];
  if (!first) return "";
  if (pts.length === 1) return `M${first[0].toFixed(1)},${first[1].toFixed(1)}`;
  const d: string[] = [`M${first[0].toFixed(1)},${first[1].toFixed(1)}`];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (!(p0 && p1)) continue;
    const cx = (p0[0] + p1[0]) / 2;
    d.push(
      `C${cx.toFixed(1)},${p0[1].toFixed(1)} ${cx.toFixed(1)},${p1[1].toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`,
    );
  }
  return d.join(" ");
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
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 480;
  const h = Math.max(80, height - 28);
  const max = Math.max(1, ...data.map((d) => d.value));
  const mid = Math.round(max / 2);
  const pts = data.map((d, i) => {
    const x = data.length <= 1 ? w / 2 : (i / (data.length - 1)) * w;
    const y = h - 10 - (d.value / max) * (h - 20);
    return [x, y] as const;
  });
  const line = buildSmoothPath(pts);
  const firstPt = pts[0];
  const lastPt = pts[pts.length - 1];
  const area =
    firstPt && lastPt
      ? `${line} L${lastPt[0].toFixed(1)},${h} L${firstPt[0].toFixed(1)},${h} Z`
      : "";
  const activePt = hoverIdx !== null ? pts[hoverIdx] : undefined;
  const activeItem = hoverIdx !== null ? data[hoverIdx] : undefined;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-stretch gap-3">
        <div
          className="flex flex-col justify-between py-1 text-right font-mono text-[11px] tabular-nums text-text-muted"
          style={{ height: h }}
        >
          <span>{max}</span>
          <span>{mid}</span>
          <span>0</span>
        </div>

        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
            className="w-full overflow-visible"
            style={{ height: h }}
            aria-hidden="true"
            onMouseMove={(e) => {
              if (data.length === 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(
                0,
                Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)),
              );
              setHoverIdx(Math.round(ratio * (data.length - 1)));
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--strut-accent)"
                  stopOpacity="0.22"
                />
                <stop
                  offset="100%"
                  stopColor="var(--strut-accent)"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>
            {[0.15, 0.5, 0.85].map((r) => (
              <line
                key={r}
                x1={0}
                x2={w}
                y1={h * r}
                y2={h * r}
                stroke="var(--strut-border-hairline)"
                strokeOpacity="0.55"
                strokeDasharray="3 4"
              />
            ))}
            {area ? <path d={area} fill={`url(#${gradId})`} /> : null}
            {line ? (
              <path
                d={line}
                fill="none"
                stroke="var(--strut-accent)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            ) : null}
            {activePt ? (
              <>
                <line
                  x1={activePt[0]}
                  x2={activePt[0]}
                  y1={0}
                  y2={h}
                  stroke="var(--strut-border-strong)"
                  strokeWidth="1"
                />
                <circle
                  cx={activePt[0]}
                  cy={activePt[1]}
                  r="4.5"
                  fill="var(--strut-surface-elevated)"
                  stroke="var(--strut-accent)"
                  strokeWidth="2"
                />
              </>
            ) : null}
          </svg>
          {activeItem && activePt ? (
            <div
              className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-control border border-border-strong bg-overlay px-2.5 py-1 text-meta shadow-[var(--strut-shadow-overlay)]"
              style={{ left: `${(activePt[0] / w) * 100}%` }}
            >
              <span className="font-medium text-text-primary">
                {activeItem.label}
              </span>
              <span className="ml-2 font-mono tabular-nums text-text-secondary">
                {activeItem.value}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between pl-7 font-mono text-[11px] text-text-muted">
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
    <div
      className={cn(
        "@container flex flex-col items-center gap-4 @sm:flex-row",
        className,
      )}
    >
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

      <div className="w-full min-w-0 flex-1 space-y-2">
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
  const total = Math.max(
    1,
    data.reduce((sum, d) => sum + d.value, 0),
  );
  return (
    <div className={cn("space-y-3.5", className)}>
      {data.map((item, idx) => {
        const pctOfMax = Math.round((item.value / max) * 100);
        const sharePct = Math.round((item.value / total) * 100);
        const barColor =
          item.tone ??
          (idx === 0 ? "var(--strut-accent)" : "var(--strut-text-muted)");
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-body">
              <span className="truncate font-medium capitalize text-text-primary">
                {item.label}
              </span>
              <span className="shrink-0 tabular-nums text-text-secondary">
                {item.value}{" "}
                <span className="text-meta text-text-muted">({sharePct}%)</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary">
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out-strong"
                style={{
                  width: `${pctOfMax}%`,
                  backgroundColor: barColor,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
