import { ArrowDown, ArrowUp } from "@gravity-ui/icons";
import { cn } from "../foundation/cn";

export interface TrendChipProps {
  value: string;
  direction?: "up" | "down" | "neutral";
  className?: string;
}

export function TrendChip({
  value,
  direction = "neutral",
  className,
}: TrendChipProps) {
  const toneClass =
    direction === "up"
      ? "bg-success-soft text-success border-success/20"
      : direction === "down"
        ? "bg-destructive-soft text-destructive border-destructive/20"
        : "bg-surface-secondary text-text-muted border-border-hairline";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums",
        toneClass,
        className,
      )}
    >
      {direction === "up" ? <ArrowUp className="h-3 w-3" /> : null}
      {direction === "down" ? <ArrowDown className="h-3 w-3" /> : null}
      <span>{value}</span>
    </span>
  );
}
