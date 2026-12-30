import { Slider as BaseSlider } from "@base-ui/react/slider";
import { useId } from "react";
import { cn } from "../../foundation/cn";

export interface RangeSliderProps {
  value: [number, number];
  onValueChange: (value: [number, number]) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  formatValue?: (val: [number, number]) => string;
  className?: string;
}

export function RangeSlider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  formatValue,
  className,
}: RangeSliderProps) {
  const labelId = useId();
  const startId = useId();
  const endId = useId();
  return (
    <div className={cn("space-y-2", className)}>
      {label ? (
        <div className="flex items-center justify-between text-meta">
          <span id={labelId} className="font-medium text-text-secondary">
            {label}
          </span>
          <span className="font-mono tabular-nums text-text-primary">
            {formatValue ? formatValue(value) : `${value[0]} – ${value[1]}`}
          </span>
        </div>
      ) : null}
      <span id={startId} hidden>
        {label ? "start" : "Range start"}
      </span>
      <span id={endId} hidden>
        {label ? "end" : "Range end"}
      </span>
      <BaseSlider.Root
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => {
          if (Array.isArray(next) && next.length >= 2) {
            onValueChange([next[0] ?? min, next[1] ?? max]);
          }
        }}
        className="relative flex h-5 w-full touch-none select-none items-center"
      >
        <BaseSlider.Control className="flex w-full items-center">
          <BaseSlider.Track className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-tertiary">
            <BaseSlider.Indicator className="h-full rounded-full bg-accent" />
          </BaseSlider.Track>
          <BaseSlider.Thumb
            index={0}
            aria-labelledby={label ? `${labelId} ${startId}` : startId}
            className="block h-4 w-4 rounded-full border border-border-control bg-surface-elevated shadow-[var(--strut-shadow-button)] transition-transform hover:scale-110 focus:outline-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--strut-focus-ring)] data-[focused]:outline data-[focused]:outline-2 data-[focused]:outline-offset-2 data-[focused]:outline-[var(--strut-focus-ring)]"
          />
          <BaseSlider.Thumb
            index={1}
            aria-labelledby={label ? `${labelId} ${endId}` : endId}
            className="block h-4 w-4 rounded-full border border-border-control bg-surface-elevated shadow-[var(--strut-shadow-button)] transition-transform hover:scale-110 focus:outline-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--strut-focus-ring)] data-[focused]:outline data-[focused]:outline-2 data-[focused]:outline-offset-2 data-[focused]:outline-[var(--strut-focus-ring)]"
          />
        </BaseSlider.Control>
      </BaseSlider.Root>
    </div>
  );
}
