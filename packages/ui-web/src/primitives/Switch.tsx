import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { useId } from "react";
import { cn } from "../foundation/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  "aria-labelledby"?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  "aria-labelledby": ariaLabelledBy,
  className,
}: SwitchProps) {
  const id = useId();
  const root = (
    <BaseSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={label}
      aria-labelledby={ariaLabelledBy}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-border-strong bg-surface-tertiary transition-colors data-[checked]:bg-accent data-[checked]:border-accent",
        !label && disabled && "cursor-not-allowed opacity-60",
        !label && className,
      )}
    >
      <BaseSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-surface-elevated shadow-sm transition-transform data-[checked]:translate-x-4" />
    </BaseSwitch.Root>
  );
  if (!label) return root;
  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2.5",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      {root}
      <span className="text-[13px] text-text-primary select-none">{label}</span>
    </label>
  );
}
