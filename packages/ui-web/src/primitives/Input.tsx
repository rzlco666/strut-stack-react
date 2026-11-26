import type { InputHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {}

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-xl bg-surface-elevated px-3 text-sm text-text-primary placeholder:text-text-muted border border-black/8 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:opacity-50 transition-shadow",
        className,
      )}
      {...props}
    />
  );
}
