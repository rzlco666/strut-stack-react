import { GRADIENT_PRESETS } from "@strut/tokens";
import { cn, DitherBackground, GradientSpecimenCard } from "@strut/ui-web";
import { useState } from "react";

export function AtmosphericTab() {
  const [variant, setVariant] = useState<"wave" | "grain" | "dots">("wave");
  const [hideText, setHideText] = useState(false);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-section font-semibold text-text-primary">
            SVG dither &amp; grain stage
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["wave", "grain", "dots"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVariant(v)}
                className={cn(
                  "rounded-control px-2.5 py-1 text-meta font-medium capitalize transition-colors",
                  variant === v
                    ? "bg-primary-bg text-primary-fg"
                    : "bg-surface-secondary text-text-secondary hover:text-text-primary",
                )}
              >
                {v}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setHideText((h) => !h)}
              className="rounded-control bg-surface-secondary px-2.5 py-1 text-meta font-medium text-text-secondary hover:text-text-primary"
            >
              {hideText ? "Show text" : "Hide text"}
            </button>
          </div>
        </div>

        <div className="relative flex h-60 items-center justify-center overflow-hidden rounded-panel border border-border-hairline bg-surface-elevated">
          <DitherBackground variant={variant} tone="accent" opacity={0.35} />
          {!hideText ? (
            <div className="relative z-10 text-center">
              <p className="font-display text-[34px] leading-none text-text-primary">
                Procedural SVG {variant}
              </p>
              <p className="mt-2 font-mono text-meta text-text-secondary">
                Adapts automatically to active preset &amp; accent
              </p>
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          5-stop atmospheric gradients
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GRADIENT_PRESETS.map((g) => (
            <GradientSpecimenCard key={g.id} gradient={g} />
          ))}
        </div>
      </section>
    </div>
  );
}
