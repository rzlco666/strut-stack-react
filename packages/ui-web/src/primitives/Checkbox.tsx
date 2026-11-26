import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";
import { cn } from "../foundation/cn";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  indeterminate?: boolean;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  indeterminate,
  disabled,
  label,
  className,
}: CheckboxProps) {
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <BaseCheckbox.Root
        checked={checked}
        indeterminate={indeterminate}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
        className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-md border border-black/15 dark:border-white/20 bg-surface-elevated text-accent-foreground data-[checked]:bg-accent data-[checked]:border-accent disabled:opacity-50"
      >
        <BaseCheckbox.Indicator>
          <Check className="h-3 w-3 stroke-[2.5]" />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {label ? (
        <span className="text-sm text-text-primary">{label}</span>
      ) : null}
    </div>
  );
}
