import { Meter as BaseMeter } from "@base-ui/react/meter";
import { cn } from "../../foundation/cn";

export interface MeterProps {
  value: number;
  min?: number;
  max?: number;
  low?: number;
  high?: number;
  label?: string;
  formatValue?: (value: number) => string;
  className?: string;
}

export function Meter({
  value,
  min = 0,
  max = 100,
  low = 50,
  high = 85,
  label,
  formatValue,
  className,
}: MeterProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const barTone =
    value >= high
      ? "bg-destructive"
      : value >= low
        ? "bg-warning"
        : "bg-success";

  return (
    <BaseMeter.Root
      value={value}
      min={min}
      max={max}
      className={cn("space-y-1.5", className)}
    >
      {label ? (
        <div className="flex items-center justify-between text-meta">
          <BaseMeter.Label className="font-medium text-text-secondary">
            {label}
          </BaseMeter.Label>
          <span className="font-mono tabular-nums text-text-primary">
            {formatValue ? formatValue(value) : `${Math.round(pct)}%`}
          </span>
        </div>
      ) : null}
      <BaseMeter.Track className="h-2 w-full overflow-hidden rounded-full bg-surface-tertiary">
        <BaseMeter.Indicator
          className={cn(
            "h-full rounded-full transition-all duration-300",
            barTone,
          )}
          style={{ width: `${pct}%` }}
        />
      </BaseMeter.Track>
    </BaseMeter.Root>
  );
}
