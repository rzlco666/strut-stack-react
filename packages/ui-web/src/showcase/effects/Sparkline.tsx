import { cn } from "../../foundation/cn";

export interface SparklineProps {
  data: readonly number[];
  width?: number;
  height?: number;
  tone?: "accent" | "success" | "warning" | "destructive";
  className?: string;
}

const STROKE_MAP = {
  accent: "stroke-accent",
  success: "stroke-success",
  warning: "stroke-warning",
  destructive: "stroke-destructive",
} as const;

export function Sparkline({
  data,
  width = 88,
  height = 24,
  tone = "accent",
  className,
}: SparklineProps) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(1, max - min);
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - 2 - ((v - min) / span) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
    >
      <polyline
        points={pts}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={STROKE_MAP[tone]}
      />
    </svg>
  );
}
