import type { ButtonHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "glass"
  | "ghost"
  | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground hover:bg-accent-hover shadow-sm border border-transparent",
  secondary:
    "bg-surface-elevated text-text-primary border border-border-hairline hover:bg-surface",
  glass:
    "strut-glass text-text-primary border border-black/8 dark:border-white/10 dark:ring-1 dark:ring-inset dark:ring-white/5 hover:bg-surface-elevated/80",
  ghost:
    "bg-transparent text-text-primary hover:bg-black/5 dark:hover:bg-white/8 border border-transparent",
  destructive:
    "bg-destructive text-white hover:opacity-90 border border-transparent",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-9 px-4 text-sm rounded-xl gap-2",
  lg: "h-11 px-5 text-sm rounded-xl gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    />
  );
}
