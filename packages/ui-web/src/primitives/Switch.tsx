import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { cn } from "../foundation/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  className,
}: SwitchProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <BaseSwitch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
        className="relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-black/10 dark:border-white/15 bg-surface transition-colors data-[checked]:bg-accent disabled:opacity-50"
      >
        <BaseSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[checked]:translate-x-4" />
      </BaseSwitch.Root>
      {label ? (
        <span className="text-sm text-text-primary">{label}</span>
      ) : null}
    </div>
  );
}
