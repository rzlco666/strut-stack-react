import { cn } from "../foundation/cn";

export interface AmbientAuraProps {
  className?: string;
}

export function AmbientAura({ className }: AmbientAuraProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden",
        className,
      )}
    >
      <div
        className="absolute -top-32 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full blur-3xl opacity-60"
        style={{
          background:
            "radial-gradient(circle, var(--strut-accent-soft) 0%, transparent 70%)",
        }}
      />
    </div>
  );
}
