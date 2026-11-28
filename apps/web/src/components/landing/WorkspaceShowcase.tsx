import { Magnifier } from "@gravity-ui/icons";
import {
  AccentPicker,
  ConcentricFrame,
  ConcentricInner,
  GlassIntensityPicker,
  Kbd,
  LocaleSwitcher,
  SegmentedControl,
  ThemeSwitcher,
} from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { usePreferences, useT } from "../../lib/preferences";
import { WorkspacePreviewPane } from "./WorkspacePreviewPane";

export function WorkspaceShowcase() {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    locale,
    setLocale,
    glass,
    setGlass,
  } = usePreferences();
  const { t } = useT();
  const [mode, setMode] = useState<"crm" | "workspace" | "table" | "rbac">(
    "crm",
  );

  return (
    <section id="showcase" className="mx-auto max-w-5xl px-4 pb-16">
      <div className="mb-5 flex justify-center">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "crm", label: "Analytics" },
            { value: "workspace", label: t("nav.workspace") },
            { value: "table", label: t("nav.records") },
            { value: "rbac", label: t("nav.rbac") },
          ]}
        />
      </div>

      <ConcentricFrame>
        <ConcentricInner>
          <div className="flex h-10 items-center justify-between border-b border-border-hairline bg-surface-elevated/70 px-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-surface-secondary px-3 py-1 text-[11px] text-text-muted">
              <Magnifier className="h-3 w-3" />
              <span>strut-stack.local</span>
            </div>
            <Kbd>⌘K</Kbd>
          </div>
          <WorkspacePreviewPane mode={mode} />
        </ConcentricInner>
      </ConcentricFrame>

      <div className="mt-5 flex justify-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-3 rounded-full glass-pill px-4 py-2">
          <AccentPicker value={accent} onChange={setAccent} />
          <span className="h-4 w-px bg-border-hairline" />
          <ThemeSwitcher value={theme} onChange={setTheme} />
          <span className="h-4 w-px bg-border-hairline" />
          <GlassIntensityPicker value={glass} onChange={setGlass} />
          <span className="h-4 w-px bg-border-hairline" />
          <LocaleSwitcher value={locale} onChange={setLocale} />
          <Link
            to="/dashboard/design-system"
            className="text-xs font-medium text-text-secondary hover:text-text-primary transition-colors pl-1"
          >
            {t("landing.designSystem")} →
          </Link>
        </div>
      </div>
    </section>
  );
}
