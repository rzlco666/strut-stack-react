import type { TextareaHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full rounded-control border border-border-hairline bg-field px-3 py-2 text-body max-md:text-base text-text-primary placeholder:text-text-muted shadow-[var(--strut-shadow-well)] hover:border-border-strong focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:opacity-60 transition-[background-color,border-color,box-shadow] duration-150 ease-out-strong",
        className,
      )}
      {...props}
    />
  );
}
