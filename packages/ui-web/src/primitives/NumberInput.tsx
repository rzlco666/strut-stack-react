import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Minus, Plus } from "@gravity-ui/icons";
import { cn } from "../foundation/cn";

export interface NumberInputProps {
  value: number | null;
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  prefix,
  suffix,
  placeholder,
  disabled,
  id,
  className,
}: NumberInputProps) {
  return (
    <BaseNumberField.Root
      id={id}
      value={value}
      onValueChange={onValueChange}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      className={cn("w-full", className)}
    >
      <BaseNumberField.Group className="flex h-9 max-md:h-11 w-full items-center overflow-hidden rounded-control border border-border-hairline bg-field shadow-[var(--strut-shadow-well)] transition-[background-color,border-color,box-shadow] duration-150 ease-out-strong hover:border-border-strong focus-within:border-accent focus-within:bg-surface-elevated focus-within:shadow-[0_0_0_3px_var(--strut-accent-soft)]">
        {prefix ? (
          <span className="pl-3 pr-1 text-body text-text-muted select-none">
            {prefix}
          </span>
        ) : null}
        <BaseNumberField.Input
          placeholder={placeholder}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-body max-md:text-base tabular-nums text-text-primary placeholder:text-text-muted outline-none",
            !prefix && "pl-3",
            !suffix && "pr-2",
          )}
        />
        {suffix ? (
          <span className="pr-2 text-body text-text-muted select-none">
            {suffix}
          </span>
        ) : null}
        <div className="flex h-full shrink-0 items-center border-l border-border-hairline">
          <BaseNumberField.Decrement
            aria-label="Decrease"
            className="flex h-full w-7 items-center justify-center text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary disabled:opacity-40"
          >
            <Minus className="h-3 w-3" />
          </BaseNumberField.Decrement>
          <BaseNumberField.Increment
            aria-label="Increase"
            className="flex h-full w-7 items-center justify-center border-l border-border-hairline text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
          </BaseNumberField.Increment>
        </div>
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}
