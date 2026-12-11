import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface ToggleProps {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
  variant?: "default" | "outline" | "glass";
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}

export function Toggle({
  pressed,
  onPressedChange,
  children,
  variant = "default",
  size = "md",
  disabled = false,
  className,
}: ToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-control font-medium transition-colors disabled:opacity-50",
        size === "sm" ? "h-8 px-2.5 text-meta" : "h-9 px-3 text-body",
        variant === "glass"
          ? pressed
            ? "glass-pill bg-accent-soft text-accent"
            : "glass-pill text-text-secondary hover:text-text-primary"
          : variant === "outline"
            ? pressed
              ? "border border-accent bg-accent-soft text-accent"
              : "border border-border-hairline bg-surface-elevated text-text-secondary hover:text-text-primary"
            : pressed
              ? "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)]"
              : "bg-transparent text-text-muted hover:bg-surface-secondary hover:text-text-primary",
        className,
      )}
    >
      {children}
    </button>
  );
}

export interface ToggleGroupOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

export interface ToggleGroupProps {
  type?: "single" | "multiple";
  value: string | string[];
  onValueChange: (value: string | string[]) => void;
  options: readonly ToggleGroupOption[];
  variant?: "default" | "outline" | "glass";
  size?: "sm" | "md";
  className?: string;
}

export function ToggleGroup({
  type = "single",
  value,
  onValueChange,
  options,
  variant = "default",
  size = "sm",
  className,
}: ToggleGroupProps) {
  const isSelected = (val: string) =>
    Array.isArray(value) ? value.includes(val) : value === val;

  const toggleItem = (val: string) => {
    if (type === "multiple") {
      const arr = Array.isArray(value) ? value : [];
      onValueChange(
        arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val],
      );
    } else {
      onValueChange(val);
    }
  };

  return (
    <fieldset
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-border-hairline bg-surface-secondary p-1",
        className,
      )}
    >
      {options.map((opt) => (
        <Toggle
          key={opt.value}
          pressed={isSelected(opt.value)}
          onPressedChange={() => toggleItem(opt.value)}
          variant={variant}
          size={size}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </Toggle>
      ))}
    </fieldset>
  );
}
