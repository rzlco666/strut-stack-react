import type { InputHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {}

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-lg bg-field px-3 text-[13px] text-text-primary placeholder:text-text-muted border border-border-hairline focus:border-border-strong focus:outline-none focus:ring-2 focus:ring-accent/35 disabled:opacity-50 transition-[background-color,border-color,box-shadow] duration-150",
        className,
      )}
      {...props}
    />
  );
}
