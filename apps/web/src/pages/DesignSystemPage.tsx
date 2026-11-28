import { Palette } from "@gravity-ui/icons";
import {
  AccentPicker,
  Accordion,
  AlertBanner,
  AreaSparkChart,
  AvatarGroup,
  Badge,
  Button,
  CapsuleBarChart,
  Card,
  CardContent,
  Checkbox,
  CopyButton,
  Dialog,
  DiffViewer,
  DonutChart,
  DropdownMenu,
  EmptyState,
  FileTree,
  GlassIntensityPicker,
  HorizontalBarList,
  Input,
  Kbd,
  KpiCard,
  LocaleSwitcher,
  PageHeader,
  Popover,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  Select,
  Sheet,
  SquircleIcon,
  StatusPill,
  Stepper,
  Switch,
  Tabs,
  Textarea,
  ThemeSwitcher,
  Timeline,
  Tooltip,
  TrendChip,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";
import { MotionPlayground } from "../components/design-system/MotionPlayground";
import { usePreferences, useT } from "../lib/preferences";

export function DesignSystemPage() {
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
  const { toast } = useToast();
  const [cat, setCat] = useState<"all" | "controls" | "charts" | "data">("all");
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState(true);
  const [sw, setSw] = useState(true);
  const [sel, setSel] = useState("active");
  const [seg, setSeg] = useState<"a" | "b">("a");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.designSystem")}
        description="Apple Liquid Glass tokens, squircles, enterprise primitives, and interactive charts."
        badge={
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <GlassIntensityPicker value={glass} onChange={setGlass} />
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
              { value: "controls", label: "Controls & Forms" },
              { value: "charts", label: "KPI & Charts" },
              { value: "data", label: "Data & Feedback" },
            ]}
          />
        }
      />

      {cat === "all" || cat === "charts" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              title="Revenue"
              value="$228,441"
              tone="accent"
              trend={{ value: "+8.2%", direction: "up" }}
              sparkline={[14, 19, 17, 25, 29, 34]}
            />
            <KpiCard
              title="Completion"
              value="67%"
              tone="success"
              progress={{ value: 67, tone: "success" }}
            />
            <KpiCard
              title="At risk"
              value="2"
              tone="warning"
              trend={{ value: "-1.4%", direction: "down" }}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="p-4">
              <p className="mb-2 text-xs font-medium text-text-muted">
                CapsuleBarChart
              </p>
              <CapsuleBarChart
                height={140}
                data={[
                  { label: "Q1", value: 24 },
                  { label: "Q2", value: 38 },
                  { label: "Q3", value: 31 },
                  { label: "Q4", value: 45 },
                ]}
              />
            </Card>
            <Card className="p-4">
              <p className="mb-2 text-xs font-medium text-text-muted">
                AreaSparkChart
              </p>
              <AreaSparkChart
                height={140}
                data={[
                  { label: "Mon", value: 12 },
                  { label: "Tue", value: 19 },
                  { label: "Wed", value: 15 },
                  { label: "Thu", value: 27 },
                  { label: "Fri", value: 32 },
                ]}
              />
            </Card>
            <Card className="p-4 space-y-4">
              <DonutChart
                centerLabel="Total"
                data={[
                  { label: "Active", value: 22 },
                  { label: "Draft", value: 14 },
                  { label: "Archived", value: 9 },
                ]}
              />
              <HorizontalBarList
                data={[
                  { label: "Operations", value: 42 },
                  { label: "Engineering", value: 28 },
                ]}
              />
            </Card>
          </div>
        </div>
      ) : null}

      {cat === "all" || cat === "controls" ? (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap gap-2">
              <Button pill onClick={() => toast({ title: t("common.saved") })}>
                Primary Pill
              </Button>
              <Button variant="accent" pill>
                Accent
              </Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="glass">Glass</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <CopyButton value="STR-0001" label="Copy ID" />
              <Button variant="secondary" onClick={() => setDialogOpen(true)}>
                Dialog
              </Button>
              <Button variant="secondary" onClick={() => setSheetOpen(true)}>
                Sheet
              </Button>
              <Popover trigger={<Button variant="secondary">Popover</Button>}>
                <p className="text-xs">Overlay popover content</p>
              </Popover>
              <DropdownMenu
                trigger={<Button variant="secondary">Menu</Button>}
                items={[
                  { id: "1", label: "Action one", onSelect: () => {} },
                  {
                    id: "2",
                    label: "Delete",
                    destructive: true,
                    onSelect: () => {},
                  },
                ]}
              />
              <Tooltip content="Tooltip hint">
                <Button variant="ghost">Tooltip</Button>
              </Tooltip>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Input placeholder="Input..." />
              <SearchInput value={search} onChange={setSearch} showShortcut />
              <Select
                value={sel}
                onValueChange={setSel}
                options={[
                  { value: "active", label: "Active" },
                  { value: "draft", label: "Draft" },
                ]}
              />
            </div>
            <Textarea placeholder="Multiline notes..." />

            <div className="flex flex-wrap items-center gap-4">
              <Checkbox
                checked={checked}
                onCheckedChange={setChecked}
                label="Checkbox"
              />
              <Switch checked={sw} onCheckedChange={setSw} label="Switch" />
              <SegmentedControl
                value={seg}
                onChange={setSeg}
                options={[
                  { value: "a", label: "Alpha" },
                  { value: "b", label: "Beta" },
                ]}
              />
              <StatusPill status="active" />
              <TrendChip value="+8.4%" direction="up" />
              <Badge tone="accent" dot>
                Accent
              </Badge>
              <Kbd>⌘K</Kbd>
              <AvatarGroup
                items={[
                  { name: "Elena" },
                  { name: "Marcus" },
                  { name: "Nadia" },
                ]}
              />
            </div>
            <ProgressBar value={72} label="Quota usage" showValue />
          </CardContent>
        </Card>
      ) : null}

      {cat === "all" || cat === "data" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <AlertBanner
              tone="info"
              title="Enterprise OKLCH Tokens"
              description="All surfaces adapt cleanly between dark and light themes."
            />
            <Stepper
              steps={[
                { id: "1", title: "Tokens", status: "complete" },
                { id: "2", title: "Primitives", status: "current" },
                { id: "3", title: "Modules", status: "upcoming" },
              ]}
            />
            <Accordion
              defaultOpenIds={["a1"]}
              items={[
                {
                  id: "a1",
                  title: "Clean architecture",
                  content: "Strict DAG across packages.",
                },
                {
                  id: "a2",
                  title: "RBAC guards",
                  content: "Route-level permission checks.",
                },
              ]}
            />
          </div>
          <div className="space-y-4">
            <DiffViewer
              before={{ status: "draft", priority: "medium" }}
              after={{ status: "active", priority: "high" }}
            />
            <Card className="p-4">
              <Timeline
                items={[
                  {
                    id: "1",
                    time: "2m ago",
                    title: "Tokens updated",
                    tone: "accent",
                  },
                  {
                    id: "2",
                    time: "1h ago",
                    title: "Build verified",
                    tone: "success",
                  },
                ]}
              />
            </Card>
            <FileTree
              nodes={[
                {
                  id: "root",
                  name: "packages",
                  children: [
                    { id: "tokens", name: "tokens", meta: "OKLCH" },
                    { id: "ui-web", name: "ui-web", meta: "30+ components" },
                  ],
                },
              ]}
            />
            <EmptyState
              title="Empty state preview"
              description="Shown when a filtered view has no rows."
            />
          </div>
        </div>
      ) : null}

      <MotionPlayground />

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Dialog preview"
      >
        <p className="text-xs text-text-muted">
          Elevated overlay dialog surface.
        </p>
      </Dialog>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Sheet preview">
        <p className="text-xs text-text-muted">Slide-over sheet surface.</p>
      </Sheet>
    </div>
  );
}
