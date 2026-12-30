import {
  FileText,
  Gear,
  House,
  Layers,
  Shield,
  TrashBin,
} from "@gravity-ui/icons";
import { type SpringPreset, springs } from "@strut/tokens";
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardInner,
  Checkbox,
  ContextMenu,
  DropdownMenu,
  EmptyState,
  FormField,
  HoverCard,
  Input,
  NumberInput,
  OtpInput,
  Popover,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  Select,
  Separator,
  StatusPill,
  Switch,
  Tabs,
  Textarea,
  Tooltip,
  useToast,
} from "@strut/ui-web";
import { CommandPalette } from "@strut/ui-web/command-palette";
import { DataTable, DateRangePicker } from "@strut/ui-web/data-table";
import {
  AspectBox,
  BrowserFrame,
  ChatMessage,
  GlassCard,
  HealthGrid,
  InlineCode,
  InsetPanel,
  LatencyBadge,
  MarkHighlight,
  MetricDelta,
  OpticalLens,
  PresenceStack,
  PromptInput,
  PromptSuggestions,
  ProseContainer,
  PulseDot,
  QuotaMeter,
  ReadingTime,
  SeverityPill,
  StreamingText,
  ToolCallCard,
  UptimeStrip,
  WorkspaceBadge,
} from "@strut/ui-web/showcase";
import type { ColumnDef } from "@tanstack/react-table";
import { m } from "motion/react";
import { useId, useState } from "react";
import { AlertDialog } from "../../primitives/AlertDialog";
import { Dialog } from "../../primitives/Dialog";
import { StatusIsland } from "../../primitives/StatusIsland";
import {
  CalendarGrid,
  CapsuleBarChart,
  ChipSelect,
  ColorPicker,
  ConcentricFrame,
  ConcentricInner,
  CreditCardInput,
  CronInput,
  type CurrencyCode,
  CurrencyInput,
  DatePicker,
  DonutChart,
  DurationInput,
  FileDropzone,
  InspectorSection,
  KpiCard,
  LiquidGlass,
  Meter,
  MetricStrip,
  MultiSelect,
  PasswordInput,
  PhoneInput,
  PinGrid,
  PropertyList,
  RangeSlider,
  Rating,
  SecretField,
  SettingRow,
  SlugInput,
  Sparkline,
  SplitWorkspace,
  StatRing,
  StepperInput,
  TagInput,
  TextReveal,
  TimePicker,
  UrlInput,
} from "../entry";
import { Accordion } from "../primitives/Accordion";
import { Collapsible } from "../primitives/Collapsible";
import { Combobox } from "../primitives/Combobox";
import { Drawer, type DrawerSide } from "../primitives/Drawer";
import { Modal } from "../primitives/Modal";
import { Pagination } from "../primitives/Pagination";
import { ScrollArea } from "../primitives/ScrollArea";
import { Slider } from "../primitives/Slider";
import { Stepper } from "../primitives/Stepper";
import { TabBar } from "../primitives/TabBar";
import { Toggle } from "../primitives/Toggle";
import { Toolbar, ToolbarGroup, ToolbarSeparator } from "../primitives/Toolbar";
import { ShowcaseCard } from "./ShowcaseCard";

const UPTIME_DAYS = Array.from({ length: 7 }, (_, i) => ({
  id: `day-${i + 1}`,
  status: i === 4 ? ("degraded" as const) : ("up" as const),
}));

function InputsSurfacesShowcase() {
  const [pin, setPin] = useState("4281");
  const [cron, setCron] = useState("0 9 * * *");
  const [url, setUrl] = useState("app.strut.dev");
  const [slug, setSlug] = useState("design-system");
  const [qty, setQty] = useState(3);
  const [chips, setChips] = useState<string[]>(["react", "oklch"]);
  const [dur, setDur] = useState({ hours: 1, minutes: 30 });
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [springOn, setSpringOn] = useState(false);
  const [springPreset, setSpringPreset] = useState<SpringPreset>("snappy");
  return (
    <Card className="space-y-4 p-4 @sm:p-5">
      <div className="grid gap-4 @md:grid-cols-2">
        <InsetPanel title="PIN &amp; stepper">
          <PinGrid value={pin} onChange={setPin} />
          <StepperInput
            value={qty}
            onChange={setQty}
            min={1}
            max={20}
            label="Seats"
          />
        </InsetPanel>
        <InsetPanel title="Duration &amp; secret">
          <DurationInput
            hours={dur.hours}
            minutes={dur.minutes}
            onChange={setDur}
          />
          <SecretField value="sk_live_strut_99481" label="API key" />
        </InsetPanel>
      </div>
      <div className="grid gap-4 @md:grid-cols-2">
        <UrlInput value={url} onChange={setUrl} />
        <SlugInput value={slug} onChange={setSlug} />
        <CronInput value={cron} onChange={setCron} />
        <CreditCardInput value={card} onChange={setCard} />
      </div>
      <ChipSelect
        options={[
          { value: "react", label: "React 19" },
          { value: "oklch", label: "OKLCH" },
        ]}
        value={chips}
        onChange={setChips}
      />
      <BrowserFrame url="https://app.strut.dev/dashboard">
        <GlassCard title="GlassCard">
          <AspectBox ratio="16/9" className="p-2 text-meta text-text-muted">
            Aspect surface
          </AspectBox>
        </GlassCard>
      </BrowserFrame>
      <div className="flex flex-wrap items-center gap-3 border-t border-border-hairline pt-4">
        <SegmentedControl
          value={springPreset}
          onChange={setSpringPreset}
          options={[
            { value: "snappy", label: "Snappy" },
            { value: "fluid", label: "Fluid" },
            { value: "gentle", label: "Gentle" },
          ]}
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setSpringOn((v) => !v)}
        >
          Spring
        </Button>
        <m.div
          animate={{ x: springOn ? 72 : 0 }}
          transition={springs[springPreset]}
          className="h-8 w-8 rounded-xl bg-accent"
        />
        <CardInner className="px-3 py-2">
          <TextReveal text="CardInner + motion" />
        </CardInner>
      </div>
    </Card>
  );
}

function NavigationChromeDemo() {
  const [tabBar, setTabBar] = useState<"home" | "layers" | "security">("home");
  const [tab, setTab] = useState<"overview" | "tokens">("overview");
  const [page, setPage] = useState(3);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  return (
    <Card className="space-y-5 p-4 @sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabBar
          value={tabBar}
          onChange={setTabBar}
          items={[
            {
              value: "home",
              label: "Overview",
              icon: <House className="h-3.5 w-3.5" />,
            },
            {
              value: "layers",
              label: "Layers",
              icon: <Layers className="h-3.5 w-3.5" />,
            },
            {
              value: "security",
              label: "RBAC",
              icon: <Shield className="h-3.5 w-3.5" />,
            },
          ]}
        />
        <Pagination page={page} pageCount={12} onPageChange={setPage} />
      </div>
      <Toolbar variant="glass">
        <ToolbarGroup>
          <Button size="sm" variant="ghost">
            <Layers className="h-3.5 w-3.5" />
            Layers
          </Button>
          <Button size="sm" variant="ghost">
            <Gear className="h-3.5 w-3.5" />
            Options
          </Button>
        </ToolbarGroup>
        <ToolbarSeparator />
        <Button size="sm" variant="rim">
          Export
        </Button>
      </Toolbar>
      <Breadcrumb
        items={[
          { label: "Strut", onClick: () => {} },
          { label: "Chrome", current: true },
        ]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        variant="underline"
        items={[
          { value: "overview", label: "Overview" },
          { value: "tokens", label: "Tokens" },
        ]}
      />
      <Separator label="Disclosure" />
      <div className="grid gap-4 @md:grid-cols-2">
        <Collapsible title="Collapsible" defaultOpen>
          Token borders on Base UI disclosure.
        </Collapsible>
        <ScrollArea className="h-24 rounded-card border border-border-hairline bg-field p-3">
          <p className="font-mono text-meta text-text-secondary">
            ScrollArea · thin scrollbar
          </p>
        </ScrollArea>
      </div>
      <Separator label="Layout pro" />
      <SplitWorkspace
        inspectorOpen={inspectorOpen}
        onInspectorOpenChange={setInspectorOpen}
        inspector={
          <InspectorSection title="Metadata">
            <PropertyList
              items={[
                { label: "Preset", value: "Obsidian" },
                { label: "RLS", value: "Enforced" },
              ]}
            />
          </InspectorSection>
        }
      >
        <PropertyList
          items={[
            { label: "Primitives", value: "150 components" },
            { label: "Tokens", value: "OKLCH" },
          ]}
        />
      </SplitWorkspace>
      <SettingRow title="Concentric frame" description="Outer/inner radii.">
        <ConcentricFrame className="bg-surface-secondary p-2">
          <ConcentricInner className="bg-surface-elevated p-3 text-meta">
            radius-inner
          </ConcentricInner>
        </ConcentricFrame>
      </SettingRow>
      <LiquidGlass
        variant="control"
        refraction
        className="px-3 py-2 text-meta text-text-secondary"
      >
        Liquid glass rim
      </LiquidGlass>
    </Card>
  );
}

function MarketingShowcase() {
  const [prompt, setPrompt] = useState("");
  const [streaming, setStreaming] = useState(false);

  return (
    <div className="space-y-4">
      <ShowcaseCard
        title="AI conversation & tools"
        description="ChatMessage, StreamingText, PromptInput, and ToolCallCard."
      >
        <ChatMessage
          sender="user"
          timestamp="14:20"
          content="Audit overflow."
        />
        <ChatMessage
          sender="assistant"
          timestamp="14:20"
          content={
            <StreamingText
              streaming={false}
              text="Container queries stack cleanly on narrow widths."
            />
          }
        />
        <PromptSuggestions
          items={[{ label: "Check hex", prompt: "Run check:hex" }]}
          onSelect={setPrompt}
        />
        <PromptInput
          value={prompt}
          onChange={setPrompt}
          streaming={streaming}
          onStop={() => setStreaming(false)}
          onSubmit={() => {
            setStreaming(true);
            window.setTimeout(() => setStreaming(false), 800);
          }}
        />
        <ToolCallCard
          name="search_ui"
          status="success"
          durationMs={14}
          summary="Catalog match"
          output='{ "count": 150 }'
        />
      </ShowcaseCard>
      <Card className="space-y-5 p-4 @sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <WorkspaceBadge name="Karya Health" plan="Pro" />
          <PresenceStack
            users={[
              { id: "u1", name: "Aria", online: true },
              { id: "u2", name: "Bima", online: true },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ReadingTime minutes={4} words={820} />
          <div className="flex flex-wrap items-center gap-2">
            <PulseDot tone="success" label="Live" />
            <LatencyBadge ms={18} label="p99" />
            <SeverityPill level="p1" />
          </div>
        </div>
        <ProseContainer>
          <p>
            <MarkHighlight tone="accent">OKLCH tokens</MarkHighlight> and{" "}
            <InlineCode copyable>check:hex</InlineCode> gate packages.
          </p>
        </ProseContainer>
        <UptimeStrip days={UPTIME_DAYS} uptimePercent="99.98%" />
        <div className="grid gap-4 @md:grid-cols-2">
          <QuotaMeter
            label="API requests"
            used={78}
            limit={100}
            unit="k"
            resetLabel="Resets in 4 days"
          />
          <MetricDelta
            label="Median latency"
            previous="24ms"
            current="18ms"
            deltaPercent={-25}
          />
        </div>
        <HealthGrid
          services={[
            { id: "api", name: "Edge API", status: "healthy", latencyMs: 14 },
            {
              id: "db",
              name: "Postgres RLS",
              status: "healthy",
              latencyMs: 22,
            },
          ]}
        />
      </Card>
    </div>
  );
}

const ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Admin" },
  { value: "ops_lead", label: "Ops Lead" },
  { value: "member", label: "Member" },
];

function FormsShowcase() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [role, setRole] = useState("ops_lead");
  const [roles, setRoles] = useState<string[]>(["super_admin"]);
  const [amount, setAmount] = useState<number | null>(1250);
  const [limit, setLimit] = useState(65);
  const [date, setDate] = useState<string | undefined>("2026-11-28");
  const [range, setRange] = useState<{ dateFrom?: string; dateTo?: string }>(
    {},
  );
  const [otp, setOtp] = useState("482910");
  const [files, setFiles] = useState<File[]>([]);
  const [checked, setChecked] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [pw, setPw] = useState("Strut@2026");
  const [time, setTime] = useState<string | undefined>("09:30");
  const [color, setColor] = useState("oklch(0.51 0.22 268)");
  const [tags, setTags] = useState<string[]>(["oklch", "rbac"]);
  const [pinned, setPinned] = useState(true);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [phone, setPhone] = useState("812 3456 7890");
  const [rating, setRating] = useState(4);
  const [gridDate, setGridDate] = useState("2026-12-02");
  const [budget, setBudget] = useState<[number, number]>([20, 75]);
  const attachmentsId = useId();
  const passwordId = useId();
  const tagsId = useId();

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <FormField label="Workspace name" htmlFor="ds-input" required>
            <Input id="ds-input" placeholder="Strut Core HQ" />
          </FormField>
          <FormField label="Quick search">
            <SearchInput value={search} onChange={setSearch} showShortcut />
          </FormField>
          <FormField label="Monthly budget" htmlFor="ds-num">
            <NumberInput
              id="ds-num"
              prefix="$"
              min={0}
              value={amount}
              onValueChange={setAmount}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <Select
            label="Status"
            id="ds-status"
            value={status}
            onValueChange={setStatus}
            className="w-full"
            options={[
              { value: "active", label: "Active", dotTone: "success" },
              { value: "draft", label: "Draft", dotTone: "warning" },
            ]}
          />
          <FormField label="Primary role">
            <Combobox
              options={ROLE_OPTIONS}
              value={role}
              onValueChange={setRole}
            />
          </FormField>
          <FormField label="Assigned roles">
            <MultiSelect
              options={ROLE_OPTIONS}
              values={roles}
              onValuesChange={setRoles}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <FormField label="Effective date">
            <DatePicker value={date} onChange={setDate} />
          </FormField>
          <FormField label="Audit window">
            <DateRangePicker
              dateFrom={range.dateFrom}
              dateTo={range.dateTo}
              onChange={setRange}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <Slider
            label="Rate limit"
            value={limit}
            onValueChange={setLimit}
            formatValue={(v) => `${v}k req/m`}
          />
          <RangeSlider
            label="Budget band"
            value={budget}
            onValueChange={setBudget}
          />
          <FormField label="2FA code">
            <OtpInput value={otp} onChange={setOtp} />
          </FormField>
        </div>

        <FormField label="Notes">
          <Textarea rows={2} placeholder="Operational context..." />
        </FormField>

        <FormField label="Attachments" htmlFor={attachmentsId}>
          <FileDropzone
            id={attachmentsId}
            files={files}
            onFilesChange={setFiles}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
          <FormField label="Password" htmlFor={passwordId}>
            <PasswordInput
              id={passwordId}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              showStrength
            />
          </FormField>
          <FormField label="Schedule time">
            <TimePicker value={time} onChange={setTime} />
          </FormField>
          <FormField label="Accent color">
            <ColorPicker value={color} onChange={setColor} />
          </FormField>
        </div>

        <FormField label="Tags" htmlFor={tagsId}>
          <TagInput id={tagsId} values={tags} onValuesChange={setTags} />
        </FormField>

        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <CurrencyInput
            currency={currency}
            onCurrencyChange={setCurrency}
            amount="1250.00"
            onAmountChange={() => {}}
          />
          <PhoneInput
            countryCode="+62"
            onCountryCodeChange={() => {}}
            phone={phone}
            onPhoneChange={setPhone}
          />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Rating value={rating} onChange={setRating} />
          <StatRing value={92} label="Uptime" tone="success" />
          <Sparkline data={[12, 18, 15, 24]} tone="success" />
          <CalendarGrid value={gridDate} onChange={setGridDate} />
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-1">
          <Toggle
            pressed={pinned}
            onPressedChange={setPinned}
            variant="outline"
          >
            Pinned
          </Toggle>
          <Checkbox
            checked={checked}
            onCheckedChange={setChecked}
            label="Require approval"
          />
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            label="HMAC signing"
          />
        </div>
      </CardContent>
    </Card>
  );
}

function OverlaysShowcase() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSide, setDrawerSide] = useState<DrawerSide>("bottom");

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            Modal
          </Button>
          <Button variant="accent" onClick={() => setDrawerOpen(true)}>
            Drawer ({drawerSide})
          </Button>
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Dialog
          </Button>
          <Button variant="destructive" onClick={() => setAlertOpen(true)}>
            AlertDialog
          </Button>
          <Button variant="secondary" onClick={() => setPaletteOpen(true)}>
            CommandPalette
          </Button>
          <Popover
            trigger={<Button variant="secondary">Popover</Button>}
            className="w-64"
          >
            <p className="text-body font-medium text-text-primary">
              Solid architectural popover
            </p>
            <p className="mt-1 text-meta text-text-muted">
              Crisp border, zero muddy blur.
            </p>
          </Popover>
          <DropdownMenu
            trigger={<Button variant="secondary">DropdownMenu</Button>}
            items={[
              {
                id: "settings",
                label: "Workspace settings",
                icon: <Gear className="h-3.5 w-3.5" />,
                shortcut: "⌘,",
                onSelect: () => {},
              },
              {
                id: "delete",
                label: "Revoke access",
                icon: <TrashBin className="h-3.5 w-3.5" />,
                separatorBefore: true,
                destructive: true,
                onSelect: () => setAlertOpen(true),
              },
            ]}
          />
          <HoverCard trigger={<Button variant="ghost">HoverCard</Button>}>
            <p className="text-body text-text-primary">Aria Vance · Active</p>
          </HoverCard>
          <Tooltip content="Precision tooltip">
            <Button variant="ghost">Tooltip</Button>
          </Tooltip>
          <SegmentedControl
            value={drawerSide}
            onChange={setDrawerSide}
            options={[
              { value: "bottom", label: "Bottom" },
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
              { value: "top", label: "Top" },
            ]}
          />
        </div>

        <Button
          size="sm"
          variant="secondary"
          onClick={() => toast({ title: "Saved", tone: "success" })}
        >
          Toast
        </Button>

        <ContextMenu
          items={[
            {
              id: "copy",
              label: "Copy resource ID",
              icon: <FileText className="h-3.5 w-3.5" />,
              onSelect: () => {},
            },
            {
              id: "delete",
              label: "Delete",
              icon: <TrashBin className="h-3.5 w-3.5" />,
              destructive: true,
              separatorBefore: true,
              onSelect: () => setAlertOpen(true),
            },
          ]}
        >
          <div className="flex h-24 items-center justify-center rounded-card border border-dashed border-border-strong bg-field text-meta text-text-muted select-none">
            Right-click for ContextMenu
          </div>
        </ContextMenu>
      </CardContent>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Create API token"
        footer={<Button onClick={() => setDialogOpen(false)}>Create</Button>}
      >
        <FormField label="Token label" htmlFor="ds-tok">
          <Input id="ds-tok" placeholder="CI/CD Deploy Key" />
        </FormField>
      </Dialog>

      <AlertDialog
        open={alertOpen}
        onOpenChange={setAlertOpen}
        title="Delete workspace"
        description="This permanently removes all records and webhook logs."
        confirmPhrase="DELETE"
        confirmLabel="Delete workspace"
        onConfirm={() => setAlertOpen(false)}
      />

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Modal"
        footer={<Button onClick={() => setModalOpen(false)}>Close</Button>}
      >
        <p className="text-body text-text-secondary">Centered modal surface.</p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        side={drawerSide}
        title={`Drawer (${drawerSide})`}
        footer={<Button onClick={() => setDrawerOpen(false)}>Done</Button>}
      >
        <p className="text-body text-text-secondary">Slide drawer.</p>
      </Drawer>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        disableGlobalShortcut
        items={[
          {
            id: "1",
            label: "Overview",
            group: "Navigation",
            shortcut: "G O",
            onSelect: () => {},
          },
        ]}
      />

      <OpticalLens />
    </Card>
  );
}

interface SampleRow {
  id: string;
  code: string;
  title: string;
  status: "active" | "pending" | "critical";
  owner: string;
}

const TABLE_ROWS: SampleRow[] = [
  {
    id: "1",
    code: "STR-101",
    title: "OKLCH token audit",
    status: "active",
    owner: "Aria",
  },
  {
    id: "2",
    code: "STR-102",
    title: "RLS verification",
    status: "pending",
    owner: "Liam",
  },
];

const TABLE_COLUMNS: ColumnDef<SampleRow, unknown>[] = [
  {
    accessorKey: "code",
    header: "Code",
    cell: ({ row }) => (
      <span className="font-mono text-meta">{row.original.code}</span>
    ),
  },
  { accessorKey: "title", header: "Record" },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusPill status={row.original.status} />,
  },
  {
    accessorKey: "owner",
    header: "Owner",
    cell: ({ row }) => <Badge tone="neutral">{row.original.owner}</Badge>,
  },
];

function DataShowcase() {
  const [cpu, setCpu] = useState(68);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const filtered = TABLE_ROWS.filter(
    (r) =>
      !search.trim() ||
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.code.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <MetricStrip
        items={[
          { label: "Components", value: "150", detail: "Base UI + OKLCH" },
          { label: "Hex gate", value: "0", detail: "Token classes only" },
        ]}
      />
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
        <KpiCard
          title="Revenue"
          value="$228k"
          tone="accent"
          sparkline={[14, 19, 16, 28]}
          trend={{ value: "+8%", direction: "up" }}
        />
        <KpiCard
          title="Completion"
          value="67%"
          tone="success"
          progress={{ value: 67, tone: "success" }}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        <Card className="p-4">
          <CapsuleBarChart
            height={120}
            data={[
              { label: "Q1", value: 24 },
              { label: "Q2", value: 38 },
              { label: "Q3", value: 31 },
            ]}
          />
        </Card>
        <Card className="space-y-3 p-4">
          <DonutChart
            centerLabel="Total"
            data={[
              { label: "Active", value: 22 },
              { label: "Draft", value: 14 },
            ]}
          />
          <Stepper
            steps={[
              { id: "1", title: "Tokens", status: "complete" },
              { id: "2", title: "Ship", status: "current" },
            ]}
          />
        </Card>
      </div>
      <Accordion
        defaultOpenIds={["a1"]}
        items={[
          {
            id: "a1",
            title: "Clean architecture",
            content: "Strict DAG across packages.",
          },
        ]}
      />
      <Card className="space-y-5 p-5">
        <div className="grid gap-4 @md:grid-cols-2">
          <div className="space-y-3">
            <Meter label="CPU load" value={cpu} low={50} high={85} />
            <Slider
              label="Adjust meter"
              value={cpu}
              min={0}
              max={100}
              onValueChange={setCpu}
            />
          </div>
          <ProgressBar label="Storage quota" value={74} showValue />
        </div>
        <StatusIsland
          tone="success"
          title="Operational"
          detail="p99 latency 11ms"
        />
        <EmptyState
          title="No records"
          description="Clear search or switch workspace."
        />
      </Card>
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body font-semibold text-text-primary">DataTable</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setLoading((v) => !v)}
          >
            {loading ? "Show rows" : "Skeleton"}
          </Button>
        </div>
        <DataTable
          data={filtered}
          columns={TABLE_COLUMNS}
          total={filtered.length}
          page={1}
          pageSize={10}
          pageCount={1}
          isLoading={loading}
          search={search}
          onSearchChange={setSearch}
        />
      </Card>
    </div>
  );
}

export function WorkbenchMidBundle({
  section,
}: {
  section?: string | undefined;
}) {
  const showAll = !section || section === "all-components";
  return (
    <>
      {showAll || section === "inputs" ? <InputsSurfacesShowcase /> : null}
      {showAll || section === "navigation" ? <NavigationChromeDemo /> : null}
      {showAll || section === "marketing" ? <MarketingShowcase /> : null}
      {showAll || section === "forms" ? <FormsShowcase /> : null}
      {showAll || section === "overlays" ? <OverlaysShowcase /> : null}
      {showAll || section === "data" ? <DataShowcase /> : null}
    </>
  );
}
