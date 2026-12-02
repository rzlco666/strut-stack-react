import { cn } from "../foundation/cn";
import { Badge } from "../primitives/Badge";

export interface ConfidenceMeterProps {
  score: number;
  label?: string;
  className?: string;
}

export function ConfidenceMeter({
  score,
  label = "Confidence",
  className,
}: ConfidenceMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone =
    clamped >= 80 ? "success" : clamped >= 50 ? "warning" : "destructive";
  const bar =
    clamped >= 80
      ? "bg-success"
      : clamped >= 50
        ? "bg-warning"
        : "bg-destructive";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="text-meta text-text-secondary">{label}</span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-tertiary">
        <div
          className={cn("h-full rounded-full transition-all", bar)}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <Badge tone={tone} className="font-mono tabular-nums">
        {clamped}%
      </Badge>
    </div>
  );
}
