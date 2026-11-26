import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../foundation/cn";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Select...",
  className,
}: SelectProps) {
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(val) => {
        if (val !== null) onValueChange(String(val));
      }}
    >
      <BaseSelect.Trigger
        className={cn(
          "inline-flex h-9 items-center justify-between gap-2 rounded-xl bg-surface-elevated px-3 text-sm text-text-primary border border-black/8 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent/40",
          className,
        )}
      >
        <BaseSelect.Value placeholder={placeholder} />
        <BaseSelect.Icon>
          <ChevronDown className="h-4 w-4 text-text-muted" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={4} className="z-50">
          <BaseSelect.Popup className="min-w-36 strut-glass rounded-xl border border-black/8 dark:border-white/10 p-1 shadow-xl">
            {options.map((opt) => (
              <BaseSelect.Item
                key={opt.value}
                value={opt.value}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm text-text-primary outline-none data-[highlighted]:bg-black/5 dark:data-[highlighted]:bg-white/10"
              >
                <BaseSelect.ItemText>{opt.label}</BaseSelect.ItemText>
                <BaseSelect.ItemIndicator>
                  <Check className="h-3.5 w-3.5 text-accent" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
