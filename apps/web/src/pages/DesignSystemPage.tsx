import { Palette } from "@gravity-ui/icons";
import {
  AccentPicker,
  LocaleSwitcher,
  PageHeader,
  SquircleIcon,
  Tabs,
  ThemeSwitcher,
} from "@strut/ui-web";
import { useState } from "react";
import { ControlsShowcase } from "../components/design-system/ControlsShowcase";
import { DataShowcase } from "../components/design-system/DataShowcase";
import { FormsShowcase } from "../components/design-system/FormsShowcase";
import { MotionPlayground } from "../components/design-system/MotionPlayground";
import { OverlaysShowcase } from "../components/design-system/OverlaysShowcase";
import { usePreferences, useT } from "../lib/preferences";

export function DesignSystemPage() {
  const { theme, setTheme, accent, setAccent, locale, setLocale } =
    usePreferences();
  const { t } = useT();
  const [cat, setCat] = useState<
    "all" | "controls" | "forms" | "overlays" | "data" | "motion"
  >("all");

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.designSystem")}
        description="Solid architectural overlays, custom form controls, OKLCH tokens, and interactive telemetry."
        badge={
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AccentPicker value={accent} onChange={setAccent} />
            <ThemeSwitcher value={theme} onChange={setTheme} />
            <LocaleSwitcher value={locale} onChange={setLocale} />
          </div>
        }
        tabs={
          <Tabs
            value={cat}
            onChange={setCat}
            variant="underline"
            items={[
              { value: "all", label: t("common.all") },
              { value: "controls", label: "Controls" },
              { value: "forms", label: "Forms" },
              { value: "overlays", label: "Overlays" },
              { value: "data", label: "Data & Charts" },
              { value: "motion", label: "Motion" },
            ]}
          />
        }
      />

      {cat === "all" || cat === "controls" ? <ControlsShowcase /> : null}
      {cat === "all" || cat === "forms" ? <FormsShowcase /> : null}
      {cat === "all" || cat === "overlays" ? <OverlaysShowcase /> : null}
      {cat === "all" || cat === "data" ? <DataShowcase /> : null}
      {cat === "all" || cat === "motion" ? <MotionPlayground /> : null}
    </div>
  );
}
