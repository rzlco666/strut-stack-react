import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { useId } from "react";
import { cn } from "../foundation/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
}: SegmentedControlProps<T>) {
  const layoutId = useId();
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-xl bg-surface p-1 border border-border-hairline",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative px-3 py-1 text-xs font-medium rounded-lg transition-colors",
              active
                ? "text-text-primary"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {active ? (
              <m.div
                layoutId={layoutId}
                transition={springs.snappy}
                className="absolute inset-0 rounded-lg bg-surface-elevated shadow-xs border border-black/6 dark:border-white/10"
              />
            ) : null}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
