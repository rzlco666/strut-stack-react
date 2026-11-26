import { type HTMLAttributes, useRef } from "react";
import { cn } from "../foundation/cn";

export interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {}

export function SpotlightCard({
  className,
  children,
  onMouseMove,
  ...props
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: decorative pointer spotlight
    <div
      ref={ref}
      onMouseMove={(e) => {
        const el = ref.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
          el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
        }
        onMouseMove?.(e);
      }}
      className={cn(
        "group relative overflow-hidden rounded-2xl bg-surface-elevated border border-black/8 dark:border-white/10 p-6 transition-shadow hover:shadow-lg",
        className,
      )}
      {...props}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), var(--strut-accent-soft), transparent 70%)",
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
