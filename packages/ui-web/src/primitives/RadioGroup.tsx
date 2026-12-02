import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { cn } from "../foundation/cn";
import { Badge } from "./Badge";

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
}

export interface RadioGroupProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly RadioOption<T>[];
  variant?: "list" | "cards";
  columns?: 2 | 3;
  disabled?: boolean;
  className?: string;
}

export function RadioGroup<T extends string>({
  value,
  onValueChange,
  options,
  variant = "list",
  columns = 3,
  disabled,
  className,
}: RadioGroupProps<T>) {
  return (
    <BaseRadioGroup
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const match = options.find((o) => o.value === next);
        if (match) onValueChange(match.value);
      }}
      className={cn(
        variant === "cards"
          ? cn(
              "@container grid grid-cols-1 gap-2.5",
              columns === 2 ? "@md:grid-cols-2" : "@lg:grid-cols-3",
            )
          : "space-y-2",
        className,
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        if (variant === "cards") {
          return (
            <BaseRadio.Root
              key={opt.value}
              value={opt.value}
              className={cn(
                "flex cursor-pointer flex-col items-start gap-1 rounded-card border p-3 text-left transition-all duration-150 focus:outline-none focus-visible:shadow-[0_0_0_3px_var(--strut-accent-soft)]",
                selected
                  ? "border-accent bg-accent-soft/35"
                  : "border-border-hairline bg-field hover:border-border-strong",
              )}
            >
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <span className="text-body font-medium text-text-primary">
                  {opt.label}
                </span>
                {opt.badge ? <Badge tone="accent">{opt.badge}</Badge> : null}
              </div>
              {opt.description ? (
                <span className="text-meta text-text-muted">
                  {opt.description}
                </span>
              ) : null}
            </BaseRadio.Root>
          );
        }

        return (
          <div
            key={opt.value}
            className={cn(
              "flex items-start gap-2.5",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <BaseRadio.Root
              id={`radio-${opt.value}`}
              value={opt.value}
              className="mt-0.5 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-field transition-colors data-[checked]:border-accent data-[checked]:bg-accent"
            >
              <BaseRadio.Indicator className="h-1.5 w-1.5 rounded-full bg-accent-foreground" />
            </BaseRadio.Root>
            <label
              htmlFor={`radio-${opt.value}`}
              className="min-w-0 cursor-pointer"
            >
              <span className="block text-body font-medium text-text-primary">
                {opt.label}
              </span>
              {opt.description ? (
                <span className="block text-meta text-text-muted">
                  {opt.description}
                </span>
              ) : null}
            </label>
          </div>
        );
      })}
    </BaseRadioGroup>
  );
}
