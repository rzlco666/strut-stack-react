import { cn } from "../foundation/cn";

export interface SpinnerProps {
  variant?: "ios" | "ring" | "dots";
  size?: "xs" | "sm" | "md" | "lg";
  tone?: "current" | "accent" | "muted";
  label?: string;
  className?: string;
}

const SIZE_PX: Record<NonNullable<SpinnerProps["size"]>, string> = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

const TONE_CLASS: Record<NonNullable<SpinnerProps["tone"]>, string> = {
  current: "text-current",
  accent: "text-accent",
  muted: "text-text-muted",
};

const SPOKES = [
  { id: "s0", angle: 0, opacity: 1 },
  { id: "s1", angle: 30, opacity: 0.92 },
  { id: "s2", angle: 60, opacity: 0.84 },
  { id: "s3", angle: 90, opacity: 0.76 },
  { id: "s4", angle: 120, opacity: 0.68 },
  { id: "s5", angle: 150, opacity: 0.6 },
  { id: "s6", angle: 180, opacity: 0.52 },
  { id: "s7", angle: 210, opacity: 0.44 },
  { id: "s8", angle: 240, opacity: 0.36 },
  { id: "s9", angle: 270, opacity: 0.28 },
  { id: "s10", angle: 300, opacity: 0.2 },
  { id: "s11", angle: 330, opacity: 0.12 },
] as const;

export function Spinner({
  variant = "ios",
  size = "md",
  tone = "current",
  label = "Loading",
  className,
}: SpinnerProps) {
  if (variant === "dots") {
    return (
      <span
        role="status"
        aria-label={label}
        className={cn(
          "inline-flex items-center gap-1",
          TONE_CLASS[tone],
          className,
        )}
      >
        {(["d0", "d1", "d2"] as const).map((id, idx) => (
          <span
            key={id}
            className="h-1.5 w-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none"
            style={{ animationDelay: `${idx * 160}ms` }}
          />
        ))}
      </span>
    );
  }

  if (variant === "ring") {
    return (
      <svg
        role="status"
        aria-label={label}
        viewBox="0 0 24 24"
        fill="none"
        className={cn(
          "animate-spin motion-reduce:animate-none",
          SIZE_PX[size],
          TONE_CLASS[tone],
          className,
        )}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeOpacity="0.2"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      role="status"
      aria-label={label}
      viewBox="0 0 24 24"
      className={cn(
        "animate-spin motion-reduce:animate-none",
        SIZE_PX[size],
        TONE_CLASS[tone],
        className,
      )}
      style={{ animationDuration: "900ms" }}
    >
      {SPOKES.map((s) => (
        <line
          key={s.id}
          x1="12"
          y1="2.5"
          x2="12"
          y2="6.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity={s.opacity}
          transform={`rotate(${s.angle} 12 12)`}
        />
      ))}
    </svg>
  );
}
