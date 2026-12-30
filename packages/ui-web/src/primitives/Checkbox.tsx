import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Check } from "@gravity-ui/icons";
import { useId } from "react";
import { cn } from "../foundation/cn";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  indeterminate?: boolean;
  disabled?: boolean;
  label?: string;
  "aria-label"?: string;
  stopPropagation?: boolean;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  indeterminate,
  disabled,
  label,
  "aria-label": ariaLabel,
  stopPropagation,
  className,
}: CheckboxProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <BaseCheckbox.Root
        id={id}
        checked={checked}
        indeterminate={indeterminate}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
        onKeyDown={
          stopPropagation
            ? (e) => {
                if (e.key === " ") e.stopPropagation();
              }
            : undefined
        }
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border border-border-strong bg-field text-accent-foreground data-[checked]:bg-accent data-[checked]:border-accent"
      >
        <BaseCheckbox.Indicator>
          <Check className="h-3 w-3" />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {label ? (
        <span className="text-[13px] text-text-primary select-none">
          {label}
        </span>
      ) : null}
    </label>
  );
}
