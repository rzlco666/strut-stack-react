import { Slider as BaseSlider } from "@base-ui/react/slider";
import { useId } from "react";
import { cn } from "../../foundation/cn";

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  formatValue?: (value: number) => string;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  formatValue,
  disabled,
  className,
}: SliderProps) {
  const labelId = useId();
  return (
    <div className={cn("space-y-2", className)}>
      {label ? (
        <div className="flex items-center justify-between text-meta">
          <span id={labelId} className="font-medium text-text-secondary">
            {label}
          </span>
          <span className="font-mono tabular-nums text-text-primary">
            {formatValue ? formatValue(value) : value}
          </span>
        </div>
      ) : null}
      <BaseSlider.Root
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(next) =>
          onValueChange(Array.isArray(next) ? (next[0] ?? min) : next)
        }
        className="relative flex h-5 w-full touch-none select-none items-center"
      >
        <BaseSlider.Control className="flex w-full items-center">
          <BaseSlider.Track className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-tertiary">
            <BaseSlider.Indicator className="h-full rounded-full bg-accent" />
          </BaseSlider.Track>
          <BaseSlider.Thumb
            aria-labelledby={label ? labelId : undefined}
            className="block h-4 w-4 rounded-full border border-border-control bg-surface-elevated shadow-[var(--strut-shadow-button)] transition-transform hover:scale-110 focus:outline-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--strut-focus-ring)] data-[focused]:outline data-[focused]:outline-2 data-[focused]:outline-offset-2 data-[focused]:outline-[var(--strut-focus-ring)]"
          />
        </BaseSlider.Control>
      </BaseSlider.Root>
    </div>
  );
}
