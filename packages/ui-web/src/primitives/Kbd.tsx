import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface KbdProps extends HTMLAttributes<HTMLElement> {}

export function Kbd({ className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-border-strong bg-surface-tertiary px-1 font-mono text-[10px] font-medium leading-none text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}
