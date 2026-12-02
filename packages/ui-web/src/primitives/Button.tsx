import type { ButtonHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "secondary"
  | "tertiary"
  | "rim"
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
    "bg-primary-bg text-primary-fg hover:bg-primary-hover shadow-[var(--strut-shadow-primary)]",
  accent:
    "bg-accent text-accent-foreground hover:bg-accent-hover shadow-[var(--strut-shadow-button)]",
  secondary:
    "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)] hover:bg-surface-secondary",
  tertiary:
    "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)] hover:bg-surface-secondary",
  rim: "bg-surface-elevated text-text-primary border border-border-strong shadow-[inset_0_1px_0_0_rgb(255_255_255_/_0.18),var(--strut-shadow-button)] hover:bg-surface-secondary",
  glass:
    "glass-pill strut-press-stretch text-text-primary hover:bg-surface-secondary/70",
  ghost:
    "bg-transparent text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
  destructive:
    "bg-surface-elevated text-destructive shadow-[var(--strut-shadow-button)] hover:bg-destructive-soft",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-body gap-1.5",
  md: "h-9 max-md:h-11 px-3.5 text-body gap-2",
  lg: "h-11 px-5 text-body gap-2",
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
        "inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-[transform,scale,background-color,box-shadow,color] duration-150 ease-out-strong active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        pill ? "rounded-full" : "rounded-control",
        sizeStyles[size],
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
