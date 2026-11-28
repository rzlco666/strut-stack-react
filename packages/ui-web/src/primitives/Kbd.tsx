import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export interface KbdProps extends HTMLAttributes<HTMLElement> {}

export function Kbd({ className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center whitespace-nowrap rounded-[5px] border border-border-strong bg-surface-tertiary px-1.5 font-mono text-[10px] font-medium leading-tight tracking-normal text-text-secondary",
        className,
      )}
      {...props}
    />
  );
}
