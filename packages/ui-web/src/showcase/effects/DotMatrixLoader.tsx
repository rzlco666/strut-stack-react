import { cn } from "../../foundation/cn";

export interface DotMatrixLoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "gap-0.5", dot: "h-1 w-1" },
  md: { box: "gap-1", dot: "h-1.5 w-1.5" },
  lg: { box: "gap-1.5", dot: "h-2 w-2" },
} as const;

const DELAYS = [
  { id: "d0", delay: 0 },
  { id: "d1", delay: 120 },
  { id: "d2", delay: 240 },
  { id: "d3", delay: 120 },
  { id: "d4", delay: 240 },
  { id: "d5", delay: 360 },
  { id: "d6", delay: 240 },
  { id: "d7", delay: 360 },
  { id: "d8", delay: 480 },
] as const;

export function DotMatrixLoader({
  size = "md",
  label = "Loading",
  className,
}: DotMatrixLoaderProps) {
  const s = SIZE_MAP[size];
  return (
    <span
      role="status"
      aria-label={label}
      className={cn("inline-grid grid-cols-3", s.box, className)}
    >
      {DELAYS.map((item) => (
        <span
          key={item.id}
          className={cn(
            "rounded-full bg-accent animate-pulse motion-reduce:animate-none",
            s.dot,
          )}
          style={{
            animationDelay: `${item.delay}ms`,
            animationDuration: "900ms",
          }}
        />
      ))}
    </span>
  );
}
