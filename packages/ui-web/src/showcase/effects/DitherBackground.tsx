import { useId } from "react";
import { cn } from "../../foundation/cn";

export interface DitherBackgroundProps {
  variant?: "wave" | "grain" | "dots";
  tone?: "accent" | "neutral" | "gradient";
  opacity?: number;
  className?: string;
}

export function DitherBackground({
  variant = "wave",
  tone = "accent",
  opacity = 0.24,
  className,
}: DitherBackgroundProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const patternId = `strut-dither-dots-${rawId}`;
  const filterId = `strut-dither-grain-${rawId}`;
  const gradId = `strut-dither-grad-${rawId}`;

  const stopColor =
    tone === "neutral"
      ? "var(--strut-text-muted)"
      : tone === "gradient"
        ? "var(--strut-chart-4)"
        : "var(--strut-accent)";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden select-none",
        className,
      )}
      style={{ opacity }}
    >
      <svg
        aria-hidden="true"
        className="h-full w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={patternId}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.5" cy="1.5" r="1" fill={stopColor} />
          </pattern>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={stopColor} stopOpacity="0.95" />
            <stop offset="55%" stopColor={stopColor} stopOpacity="0.35" />
            <stop offset="100%" stopColor={stopColor} stopOpacity="0" />
          </linearGradient>
          <filter id={filterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        {variant === "dots" ? (
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        ) : null}
        {variant === "wave" ? (
          <>
            <rect width="100%" height="100%" fill={`url(#${gradId})`} />
            <rect
              width="100%"
              height="100%"
              fill={`url(#${patternId})`}
              opacity="0.55"
            />
          </>
        ) : null}
        {variant === "grain" ? (
          <rect
            width="100%"
            height="100%"
            filter={`url(#${filterId})`}
            opacity="0.55"
          />
        ) : null}
      </svg>
    </div>
  );
}
