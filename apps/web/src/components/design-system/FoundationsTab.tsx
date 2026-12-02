import {
  ANTI_SLOP_RULES,
  COLOR_SPECIMENS,
  THEME_PRESET_META,
} from "@strut/tokens";
import { ColorSpecimenCard, cn } from "@strut/ui-web";
import { usePreferences } from "../../lib/preferences";

export function FoundationsTab() {
  const { preset, setPreset } = usePreferences();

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
