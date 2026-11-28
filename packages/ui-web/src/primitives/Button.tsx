import type { ButtonHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "secondary"
  | "tertiary"
  | "glass"
  | "ghost"
  | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-primary-bg text-primary-fg hover:bg-primary-hover strut-surface-button border border-transparent",
  accent:
    "bg-accent text-accent-foreground hover:bg-accent-hover strut-surface-button border border-transparent",
  secondary:
    "bg-surface-secondary text-text-primary border border-border-hairline hover:bg-surface-tertiary strut-surface-button",
  tertiary:
    "bg-surface-elevated text-text-primary border border-border-hairline hover:bg-surface-secondary",
  glass: "apple-glass-pill text-text-primary hover:bg-surface-secondary/70",
  ghost:
    "bg-transparent text-text-secondary hover:bg-surface-secondary hover:text-text-primary border border-transparent",
  destructive:
    "bg-destructive text-white hover:opacity-90 border border-transparent strut-surface-button",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9 px-3.5 text-[13px] gap-2",
  lg: "h-10 px-5 text-sm gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  pill = false,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(.23,1,.32,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        pill ? "rounded-full" : "rounded-lg",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    />
  );
}
