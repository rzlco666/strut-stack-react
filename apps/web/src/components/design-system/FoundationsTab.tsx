import { cn, Input, SegmentedControl } from "@strut/ui-web";
import {
  ANTI_SLOP_RULES,
  COLOR_SPECIMENS,
  ColorSpecimenCard,
  DitherBackground,
  GRADIENT_PRESETS,
  GradientSpecimenCard,
  THEME_PRESET_META,
  TYPOGRAPHY_SPECIMENS,
  TypographySpecimenCard,
} from "@strut/ui-web/showcase";
import { useState } from "react";
import { usePreferences } from "../../lib/preferences";

export function FoundationsTab() {
  const { preset, setPreset, font, setFont } = usePreferences();
  const [sample, setSample] = useState(
    "Crafted interfaces start with disciplined typography.",
  );
  const [weight, setWeight] = useState<"400" | "500" | "600">("500");
  const [tracking, setTracking] = useState<"tight" | "normal" | "wide">(
    "normal",
  );
  const weightClass =
    weight === "400"
      ? "font-normal"
      : weight === "600"
        ? "font-semibold"
        : "font-medium";
  const trackingClass =
    tracking === "tight"
      ? "tracking-tight"
      : tracking === "wide"
        ? "tracking-wide"
        : "tracking-normal";

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-section font-semibold text-text-primary">
            4-layer token architecture
          </h2>
          <span className="font-mono text-meta text-text-muted">
            Foundations → Presets → Semantic → Layers
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PRESET_META.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={cn(
                  "flex flex-col justify-between gap-3 p-3.5 text-left tactile-card transition-all",
                  active && "ring-2 ring-accent",
                )}
              >
                <div className="flex items-center gap-1.5">
                  {p.lightSwatches.map((sw) => (
                    <span
                      key={sw}
                      className="h-4 w-4 rounded-full border border-border-strong"
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
                <div>
                  <p className="text-body font-semibold text-text-primary">
                    {p.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {p.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-section font-semibold text-text-primary">
            Color specimens &amp; anti-pattern rules
          </h2>
          <span className="font-mono text-meta text-text-muted">
            10 OKLCH specimens · WCAG AA/AAA
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_SPECIMENS.map((s) => (
            <ColorSpecimenCard key={s.id} specimen={s} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          Dither &amp; gradients
        </h2>
        <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-panel border border-border-hairline bg-surface-elevated">
          <DitherBackground variant="wave" tone="accent" opacity={0.35} />
          <p className="relative z-10 font-mono text-meta text-text-secondary">
            SVG dither adapts to preset and accent
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {GRADIENT_PRESETS.slice(0, 2).map((g) => (
            <GradientSpecimenCard key={g.id} gradient={g} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          Typography pairings
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TYPOGRAPHY_SPECIMENS.map((spec) => (
            <TypographySpecimenCard
              key={spec.pairing}
              specimen={spec}
              active={font === spec.pairing}
              onSelect={() => setFont(spec.pairing)}
            />
          ))}
        </div>
        <div className="space-y-4 p-5 tactile-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
            <div className="min-w-[200px] flex-1">
              <Input
                value={sample}
                onChange={(e) => setSample(e.target.value)}
                placeholder="Type custom specimen text..."
                aria-label="Sample typography text"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                value={weight}
                onChange={setWeight}
                options={[
                  { value: "400", label: "400" },
                  { value: "500", label: "500" },
                  { value: "600", label: "600" },
                ]}
              />
              <SegmentedControl
                value={tracking}
                onChange={setTracking}
                options={[
                  { value: "tight", label: "Tight" },
                  { value: "normal", label: "Normal" },
                  { value: "wide", label: "Wide" },
                ]}
              />
            </div>
          </div>
          <p className="font-mono text-meta text-text-muted">
            Live scale waterfall ({font})
          </p>
          <p
            className={cn(
              "font-display text-[34px] leading-[1.08] text-text-primary",
              trackingClass,
            )}
          >
            {sample}
          </p>
          <p className={cn("text-body text-text-secondary", weightClass)}>
            Body · 13px / 20px
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          Design rules (anti-slop contract)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ANTI_SLOP_RULES.map((r) => (
            <div key={r.title} className="space-y-1.5 p-4 tactile-card">
              <p className="text-body font-semibold text-text-primary">
                {r.title}
              </p>
              <p className="text-meta leading-relaxed text-text-secondary">
                {r.rule}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
