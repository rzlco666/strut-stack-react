import {
  AccentPicker,
  Badge,
  Button,
  GlassIntensityPicker,
  Input,
  Kbd,
  ThemeSwitcher,
} from "@strut/ui-web";
import { AreaSparkChart } from "@strut/ui-web/showcase";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { usePreferences, useT } from "../../lib/preferences";

const SAMPLE_SERIES = [
  { label: "W1", value: 14 },
  { label: "W2", value: 19 },
  { label: "W3", value: 16 },
  { label: "W4", value: 28 },
  { label: "W5", value: 34 },
];

export function ComponentShowcaseGrid() {
  const { t } = useT();
  const { theme, setTheme, accent, setAccent, glass, setGlass } =
    usePreferences();
  const [note, setNote] = useState("");

  return (
    <section
      id="components"
      className="mx-auto max-w-[1200px] border-t border-border-hairline px-4 py-16 md:py-24"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h2 className="font-display text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.06] tracking-[-0.02em] text-text-primary">
            {t("landing.componentsTitle")}
          </h2>
          <p className="max-w-[56ch] text-[16px] leading-6 text-text-secondary">
            {t("landing.componentsBody")}
          </p>
        </div>
        <Link to="/dashboard/design-system">
          <Button variant="secondary" size="md">
            {t("landing.designSystem")}
          </Button>
        </Link>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 tactile-card p-6">
          <h3 className="text-title font-semibold text-text-primary">
            Bevelled controls & wells
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="md">
              Save changes
            </Button>
            <Button variant="secondary" size="md">
              Cancel
            </Button>
            <Button variant="ghost" size="md">
              Reset
            </Button>
          </div>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Workspace name"
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge tone="success" dot>
              Active
            </Badge>
            <Badge tone="warning" dot>
              Pending review
            </Badge>
            <Kbd>Ctrl K</Kbd>
          </div>
        </div>

        <div className="space-y-4 tactile-card p-6">
          <h3 className="text-title font-semibold text-text-primary">
            Live appearance studio
          </h3>
          <div className="space-y-3 text-body">
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Theme</span>
              <ThemeSwitcher value={theme} onChange={setTheme} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Accent</span>
              <AccentPicker value={accent} onChange={setAccent} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-secondary">Glass</span>
              <GlassIntensityPicker value={glass} onChange={setGlass} />
            </div>
          </div>
        </div>

        <div className="space-y-3 tactile-card p-6">
          <h3 className="text-title font-semibold text-text-primary">
            Interactive telemetry
          </h3>
          <AreaSparkChart data={SAMPLE_SERIES} height={150} />
        </div>
      </div>
    </section>
  );
}
