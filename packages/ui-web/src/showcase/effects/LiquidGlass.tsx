import { type CSSProperties, type ReactNode, useId } from "react";
import { cn } from "../../foundation/cn";

export interface LiquidGlassProps {
  children: ReactNode;
  variant?: "regular" | "clear" | "control";
  refraction?: boolean;
  pressStretch?: boolean;
  bend?: number;
  frost?: number;
  className?: string;
  style?: CSSProperties;
}

export function LiquidGlass({
  children,
  variant = "regular",
  refraction = true,
  pressStretch = false,
  bend = 12,
  frost = 20,
  className,
  style,
}: LiquidGlassProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const filterId = `strut-glass-refract-${rawId}`;
  const isClear = variant === "clear";
  const surfaceClass =
    variant === "control"
      ? "glass-pill"
      : isClear
        ? "border border-border-hairline bg-surface-glass/50 shadow-[var(--glass-specular),var(--glass-shadow)]"
        : "glass-sidebar";

  return (
    <div
      className={cn(
        "relative overflow-hidden",
        surfaceClass,
        pressStretch && "strut-press-stretch",
        className,
      )}
      style={{
        backdropFilter: `blur(${frost}px) saturate(var(--glass-sat, 175%))`,
        WebkitBackdropFilter: `blur(${frost}px) saturate(var(--glass-sat, 175%))`,
        ...style,
      }}
    >
      {refraction ? (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        >
          <defs>
            <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.015"
                numOctaves="2"
                seed="4"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale={bend}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      ) : null}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] border border-white/10"
        style={refraction ? { filter: `url(#${filterId})` } : undefined}
      />
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
}
