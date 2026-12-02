import { TYPOGRAPHY_SPECIMENS } from "@strut/tokens";
import {
  cn,
  Input,
  SegmentedControl,
  TypographySpecimenCard,
} from "@strut/ui-web";
import { useState } from "react";
import { usePreferences } from "../../lib/preferences";

export function TypographyTab() {
  const { font, setFont } = usePreferences();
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
          {sample || "Crafted interfaces start with disciplined typography."}
        </p>
        <p
          className={cn(
            "text-page text-text-primary",
            weightClass,
            trackingClass,
          )}
        >
          Page heading · 28px / 34px
        </p>
        <p
          className={cn(
            "text-section text-text-primary",
            weightClass,
            trackingClass,
          )}
        >
          Section heading · 20px / 28px
        </p>
        <p className={cn("text-title text-text-primary", weightClass)}>
          Card title · 16px / 24px
        </p>
        <p className="text-body text-text-secondary">
          Body copy · 13px / 20px — Readable density without visual noise.
        </p>
        <p className="font-mono text-meta tabular-nums text-text-muted">
          Monospace telemetry · 12px · 0123456789 · 99.98%
        </p>
      </div>
    </div>
  );
}
