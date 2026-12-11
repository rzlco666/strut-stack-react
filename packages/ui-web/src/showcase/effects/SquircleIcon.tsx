import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export type SquircleTone =
  | "blue"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "slate";

const toneMap: Record<SquircleTone, string> = {
  blue: "squircle-blue",
  indigo: "squircle-indigo",
  emerald: "squircle-emerald",
  amber: "squircle-amber",
  rose: "squircle-rose",
  violet: "squircle-violet",
  slate: "squircle-slate",
};

const sizeMap = {
  sm: "h-7 w-7 rounded-[8px]",
  md: "h-9 w-9 rounded-[11px]",
  lg: "h-11 w-11 rounded-[14px]",
} as const;

export interface SquircleIconProps {
  tone?: SquircleTone;
  size?: keyof typeof sizeMap;
  children: ReactNode;
  className?: string;
}

export function SquircleIcon({
  tone = "blue",
  size = "md",
  children,
  className,
}: SquircleIconProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-white shadow-sm ring-1 ring-inset ring-white/25",
        toneMap[tone],
        sizeMap[size],
        className,
      )}
    >
      {children}
    </span>
  );
}
