import { Palette } from "@gravity-ui/icons";
import { Badge, Spinner } from "@strut/ui-web";
import { PageHeader, SquircleIcon } from "@strut/ui-web/showcase";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  DesignSystemSidebar,
  type DsSectionId,
} from "../components/design-system/DesignSystemSidebar";
import { FoundationsTab } from "../components/design-system/FoundationsTab";
import { WorkbenchStage } from "../components/design-system/WorkbenchStage";
import { loadDisplayFonts } from "../lib/font-loader";
import { useT } from "../lib/preferences";

const ComponentsWorkbench = lazy(() =>
  import("../components/design-system/ComponentsWorkbenchHost").then((m) => ({
    default: m.ComponentsWorkbenchHost,
  })),
);

const COMPONENTS_WORKBENCH_META = {
  code: `import { Button, FormField } from "@strut/ui-web";\nimport { Modal, PromptInput, Rating, TabBar, UptimeStrip } from "@strut/ui-web/showcase";\nimport { DataTable } from "@strut/ui-web/data-table";`,
  imports: `Button, FormField, CommandPalette, DataTable, MetricStrip; showcase: Modal, Drawer, TabBar, PromptInput, PricingTierCard, Rating`,
  replacesNative:
    "native inputs, dialogs, tables, nav shells, billing and chat UIs",
  mcpHint: "search_ui({ query: 'controls' })",
} as const;

export function DesignSystemPage() {
  const { t } = useT();
  const [section, setSection] = useState<DsSectionId>("foundations");

  useEffect(() => {
    void loadDisplayFonts();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.designSystem")}
        description="148 zero-hex Base UI & OKLCH components, 0 native browser controls, and AI-friendly contracts."
        badge={
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
        }
        actions={
          <Badge tone="accent" dot className="font-mono text-[11px]">
            148 components · 0 native controls
          </Badge>
        }
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-[230px_1fr]">
        <DesignSystemSidebar value={section} onChange={setSection} />

        <div className="min-w-0">
          {section === "foundations" ? <FoundationsTab /> : null}

          {section !== "foundations" ? (
            <WorkbenchStage
              codeSnippet={COMPONENTS_WORKBENCH_META.code}
              aiSpec={COMPONENTS_WORKBENCH_META}
            >
              <Suspense
                fallback={
                  <div className="flex justify-center py-16">
                    <Spinner />
                  </div>
                }
              >
                <ComponentsWorkbench section={section} />
              </Suspense>
            </WorkbenchStage>
          ) : null}
        </div>
      </div>
    </div>
  );
}
