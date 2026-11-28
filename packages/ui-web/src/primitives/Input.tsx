import type { InputHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {}

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-9 max-md:h-11 w-full rounded-control border border-border-hairline bg-field px-3 text-body max-md:text-base text-text-primary placeholder:text-text-muted shadow-[var(--strut-shadow-well)] hover:border-border-strong focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:opacity-60 transition-[background-color,border-color,box-shadow] duration-150 ease-out-strong",
        className,
      )}
      {...props}
    />
  );
}
