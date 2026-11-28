import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "@gravity-ui/icons";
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
  disabled?: boolean;
  className?: string;
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  disabled,
  className,
}: SelectProps) {
  const selectedLabel =
    options.find((opt) => opt.value === value)?.label ?? placeholder;
  return (
    <BaseSelect.Root
      value={value}
      disabled={disabled}
      onValueChange={(val) => {
        if (val !== null) onValueChange(String(val));
      }}
    >
      <BaseSelect.Trigger
        className={cn(
          "inline-flex h-9 items-center justify-between gap-2 rounded-lg bg-field px-3 text-[13px] text-text-primary border border-border-hairline focus:border-border-strong focus:outline-none focus:ring-2 focus:ring-accent/35 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className="truncate">{selectedLabel}</span>
        <BaseSelect.Icon>
          <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={4} className="z-50">
          <BaseSelect.Popup className="min-w-36 glass-overlay rounded-xl p-1">
            {options.map((opt) => (
              <BaseSelect.Item
                key={opt.value}
                value={opt.value}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-text-primary outline-none data-[highlighted]:bg-surface-secondary"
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
