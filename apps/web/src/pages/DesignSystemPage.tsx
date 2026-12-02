import { Palette } from "@gravity-ui/icons";
import { Badge, PageHeader, SquircleIcon } from "@strut/ui-web";
import { useState } from "react";
import { AiAgenticShowcase } from "../components/design-system/AiAgenticShowcase";
import { AtmosphericTab } from "../components/design-system/AtmosphericTab";
import { ControlsShowcase } from "../components/design-system/ControlsShowcase";
import { DataShowcase } from "../components/design-system/DataShowcase";
import { DataTableShowcase } from "../components/design-system/DataTableShowcase";
import {
  DesignSystemSidebar,
  type DsSectionId,
} from "../components/design-system/DesignSystemSidebar";
import { EditorialTelemetryShowcase } from "../components/design-system/EditorialTelemetryShowcase";
import { ExtendedCraftShowcase } from "../components/design-system/ExtendedCraftShowcase";
import { FeedbackStatusShowcase } from "../components/design-system/FeedbackStatusShowcase";
import { FormsShowcase } from "../components/design-system/FormsShowcase";
import { FoundationsTab } from "../components/design-system/FoundationsTab";
import { InputsSurfacesShowcase } from "../components/design-system/InputsSurfacesShowcase";
import { LayoutProShowcase } from "../components/design-system/LayoutProShowcase";
import { LiquidGlassLabTab } from "../components/design-system/LiquidGlassLabTab";
import { MotionPlayground } from "../components/design-system/MotionPlayground";
import { NavigationChromeShowcase } from "../components/design-system/NavigationChromeShowcase";
import { OverlaysShowcase } from "../components/design-system/OverlaysShowcase";
import { SaasCollabShowcase } from "../components/design-system/SaasCollabShowcase";
import { TypographyTab } from "../components/design-system/TypographyTab";
import { WorkbenchStage } from "../components/design-system/WorkbenchStage";
import { useT } from "../lib/preferences";

const SECTION_META: Record<
  Exclude<
    DsSectionId,
    "foundations" | "typography" | "atmospheric" | "glass-lab"
  >,
  {
    code: string;
    imports: string;
    replacesNative: string;
    mcpHint: string;
  }
> = {
  all: {
    code: `import { Button, Modal, Drawer, Spinner, TimePicker, ColorPicker, DataTable } from "@strut/ui-web";`,
    imports: `@strut/ui-web (150 zero-hex Base UI & OKLCH components)`,
    replacesNative:
      "<select>, <input type='time|color|password'>, <details>, <meter>, <progress>, <dialog>, native spinners",
    mcpHint: "Call search_ui({}) then get_ui_code({ componentName })",
  },
  controls: {
    code: `import { Button, Badge, Avatar, SquircleIcon, CopyButton } from "@strut/ui-web";

export function ActionsExample() {
  return (
    <div className="flex items-center gap-2">
      <Button variant="primary">Primary</Button>
      <Button variant="rim">Rim</Button>
      <Button variant="glass">Glass</Button>
      <Badge tone="accent" dot>Enterprise</Badge>
    </div>
  );
}`,
    imports: `Button, Toggle, ToggleGroup, Badge, Avatar, SquircleIcon, CopyButton, Kbd`,
    replacesNative: "native <button>, unstyled toggle buttons",
    mcpHint: "search_ui({ query: 'controls' })",
  },
  forms: {
    code: `import { FormField, PasswordInput, TimePicker, ColorPicker, TagInput } from "@strut/ui-web";

export function FormsExample() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormField label="Password"><PasswordInput showStrength /></FormField>
      <FormField label="Schedule"><TimePicker value="09:30" onChange={() => {}} /></FormField>
      <FormField label="Token"><ColorPicker value="oklch(0.51 0.22 268)" onChange={() => {}} /></FormField>
    </div>
  );
}`,
    imports: `FormField, Input, PasswordInput, TimePicker, ColorPicker, TagInput, Select, Combobox, DatePicker`,
    replacesNative:
      "<select>, <input type='time'>, <input type='color'>, <input type='password'>, <input type='date'>",
    mcpHint: "search_ui({ query: 'forms' })",
  },
  overlays: {
    code: `import { Modal, Drawer, Button } from "@strut/ui-web";

export function OverlaysExample({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  return (
    <Modal open={open} onOpenChange={setOpen} title="Liquid Glass Modal" glass>
      <p className="text-body text-text-secondary">Accessible Base UI modal.</p>
    </Modal>
  );
}`,
    imports: `Modal, Drawer, Dialog, AlertDialog, Sheet, CommandPalette, Popover, DropdownMenu, ContextMenu`,
    replacesNative: "<dialog>, window.confirm(), window.alert()",
    mcpHint: "search_ui({ query: 'overlays' })",
  },
  navigation: {
    code: `import { TabBar, Collapsible, Pagination } from "@strut/ui-web";

export function NavigationExample() {
  return (
    <div className="space-y-4">
      <TabBar value="home" onChange={() => {}} items={[{ value: "home", label: "Overview" }]} />
      <Collapsible title="Advanced options">Semantic disclosure panel.</Collapsible>
      <Pagination page={3} pageCount={12} onPageChange={() => {}} />
    </div>
  );
}`,
    imports: `TabBar, Toolbar, Collapsible, Pagination, Breadcrumb, Tabs, Stepper, ScrollArea`,
    replacesNative: "<details>/<summary>, native scrollbars",
    mcpHint: "search_ui({ query: 'navigation' })",
  },
  feedback: {
    code: `import { Spinner, Meter, StatusIsland, AlertBanner } from "@strut/ui-web";

export function FeedbackExample() {
  return (
    <div className="space-y-3">
      <Spinner variant="ios" size="md" tone="accent" />
      <Meter label="CPU load" value={68} low={50} high={85} />
      <StatusIsland tone="success" title="Operational" detail="11ms p99" />
    </div>
  );
}`,
    imports: `Spinner, DotMatrixLoader, Meter, ProgressBar, StatusIsland, StatusPill, AlertBanner, Skeleton`,
    replacesNative: "<meter>, <progress>, native CSS spinners",
    mcpHint: "search_ui({ query: 'feedback' })",
  },
  data: {
    code: `import { DataTable, MetricStrip, KpiCard, CapsuleBarChart, DonutChart, DiffViewer } from "@strut/ui-web";`,
    imports: `DataTable, MetricStrip, KpiCard, CapsuleBarChart, AreaSparkChart, DonutChart, DiffViewer, Timeline, FileTree`,
    replacesNative: "raw <table>, unstyled data lists",
    mcpHint: "search_ui({ category: 'data-table' })",
  },
  layout: {
    code: `import { SplitWorkspace, PropertyList, KeyValueList, SettingRow, BentoGrid, CodeBlock } from "@strut/ui-web";`,
    imports: `SplitWorkspace, PropertyList, KeyValueList, SettingRow, ConcentricFrame, BentoGrid, CodeBlock`,
    replacesNative: "ad-hoc flex/grid wrappers, <pre> without copy",
    mcpHint: "search_ui({ query: 'layout' })",
  },
  motion: {
    code: `import { m } from "motion/react";\nimport { springs } from "@strut/tokens";`,
    imports: `MotionProvider, TextReveal, BentoGrid, OpticalLens`,
    replacesNative: "uncalibrated CSS keyframes",
    mcpHint: "search_ui({ category: 'motion' })",
  },
  ai: {
    code: `import { PromptInput, ChatMessage, StreamingText, ToolCallCard } from "@strut/ui-web";`,
    imports: `PromptInput, StreamingText, ThinkingIndicator, CitationChip, ChatMessage, ToolCallCard`,
    replacesNative: "raw chat divs and unstyled prompt textareas",
    mcpHint: "search_ui({ query: 'ai' })",
  },
  extended: {
    code: `import { Rating, CurrencyInput, RangeSlider, StatRing, Carousel } from "@strut/ui-web";`,
    imports: `Rating, CurrencyInput, PhoneInput, RangeSlider, StatRing, Sparkline, Banner, Carousel, CalendarGrid`,
    replacesNative: "native range/date/tel inputs and ad-hoc carousels",
    mcpHint: "search_ui({ query: 'rating' })",
  },
  editorial: {
    code: `import { Blockquote, Callout, UptimeStrip, QuotaMeter, HealthGrid } from "@strut/ui-web";`,
    imports: `Blockquote, Callout, InlineCode, ChangelogEntry, UptimeStrip, LatencyBadge, QuotaMeter, HealthGrid, LogLine`,
    replacesNative: "raw <blockquote>, <pre>, unstyled status tables",
    mcpHint: "search_ui({ query: 'uptime' })",
  },
  "inputs-surfaces": {
    code: `import { PinGrid, CronInput, SlugInput, BrowserFrame, GlassCard } from "@strut/ui-web";`,
    imports: `PinGrid, CronInput, UrlInput, SlugInput, SecretField, StepperInput, ChipSelect, BrowserFrame, DeviceMockup`,
    replacesNative: "raw <input> groups and ad-hoc preview frames",
    mcpHint: "search_ui({ query: 'cron' })",
  },
  saas: {
    code: `import { PricingTierCard, UsageSummaryCard, InvoiceRow, ChecklistCard } from "@strut/ui-web";`,
    imports: `PricingTierCard, UsageSummaryCard, InvoiceRow, WorkspaceBadge, MemberRow, PresenceStack, CommentThread`,
    replacesNative: "custom billing tables and ad-hoc collaboration cards",
    mcpHint: "search_ui({ query: 'pricing' })",
  },
};

export function DesignSystemPage() {
  const { t } = useT();
  const [section, setSection] = useState<DsSectionId>("foundations");

  const isFoundation =
    section === "foundations" ||
    section === "typography" ||
    section === "atmospheric" ||
    section === "glass-lab";

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.designSystem")}
        description="150 zero-hex Base UI & OKLCH components, 0 native browser controls, and AI-friendly contracts."
        badge={
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
        }
        actions={
          <Badge tone="accent" dot className="font-mono text-[11px]">
            150 components · 0 native controls
          </Badge>
        }
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-[230px_1fr]">
        <DesignSystemSidebar value={section} onChange={setSection} />

        <div className="min-w-0">
          {section === "foundations" ? <FoundationsTab /> : null}
          {section === "typography" ? <TypographyTab /> : null}
          {section === "atmospheric" ? <AtmosphericTab /> : null}
          {section === "glass-lab" ? <LiquidGlassLabTab /> : null}

          {!isFoundation ? (
            <WorkbenchStage
              codeSnippet={SECTION_META[section].code}
              aiSpec={SECTION_META[section]}
            >
              {section === "all" || section === "controls" ? (
                <ControlsShowcase />
              ) : null}
              {section === "all" || section === "forms" ? (
                <FormsShowcase />
              ) : null}
              {section === "all" || section === "overlays" ? (
                <OverlaysShowcase />
              ) : null}
              {section === "all" || section === "navigation" ? (
                <NavigationChromeShowcase />
              ) : null}
              {section === "all" || section === "feedback" ? (
                <FeedbackStatusShowcase />
              ) : null}
              {section === "all" || section === "data" ? (
                <>
                  <DataTableShowcase />
                  <DataShowcase />
                </>
              ) : null}
              {section === "all" || section === "layout" ? (
                <LayoutProShowcase />
              ) : null}
              {section === "all" || section === "motion" ? (
                <MotionPlayground />
              ) : null}
              {section === "all" || section === "ai" ? (
                <AiAgenticShowcase />
              ) : null}
              {section === "all" || section === "extended" ? (
                <ExtendedCraftShowcase />
              ) : null}
              {section === "all" || section === "editorial" ? (
                <EditorialTelemetryShowcase />
              ) : null}
              {section === "all" || section === "inputs-surfaces" ? (
                <InputsSurfacesShowcase />
              ) : null}
              {section === "all" || section === "saas" ? (
                <SaasCollabShowcase />
              ) : null}
            </WorkbenchStage>
          ) : null}
        </div>
      </div>
    </div>
  );
}
