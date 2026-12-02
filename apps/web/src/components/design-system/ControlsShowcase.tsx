import { Layers, Palette, Shield } from "@gravity-ui/icons";
import {
  AccentPicker,
  Avatar,
  AvatarGroup,
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CopyButton,
  DotMatrixLoader,
  GlassIntensityPicker,
  Kbd,
  LocaleSwitcher,
  ProgressBar,
  SegmentedControl,
  Separator,
  SquircleIcon,
  StatusIsland,
  StatusPill,
  StrutLogo,
  Tabs,
  ThemeSwitcher,
  TrendChip,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";
import { usePreferences } from "../../lib/preferences";

export function ControlsShowcase() {
  const { toast } = useToast();
  const prefs = usePreferences();
  const [seg, setSeg] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [tab, setTab] = useState<"overview" | "audit" | "members">("overview");

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() =>
              toast({
                title: "Action completed",
                description: "Changes synced to workspace ledger.",
                tone: "success",
              })
            }
          >
            Primary
          </Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="tertiary">Tertiary</Button>
          <Button variant="rim">Rim</Button>
          <Button variant="glass">Glass</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button pill size="sm">
            Pill sm
          </Button>
          <Button disabled size="sm">
            Disabled
          </Button>
          <CopyButton value="STR-0042" label="Copy ID" />
        </div>

        <Separator />

        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status="active" />
          <StatusPill status="pending" />
          <StatusPill status="critical" />
          <Badge tone="neutral">Neutral</Badge>
          <Badge tone="accent" dot>
            Accent
          </Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="destructive">Destructive</Badge>
          <TrendChip value="+12.4%" direction="up" />
          <TrendChip value="-2.1%" direction="down" />
          <Kbd>Ctrl K</Kbd>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Avatar name="Aria" size="sm" />
            <Avatar name="Liam" size="md" />
            <Avatar name="Nadia" size="lg" />
          </div>
          <AvatarGroup
            items={[{ name: "Aria" }, { name: "Liam" }, { name: "Nadia" }]}
          />
          <div className="flex items-center gap-1.5">
            {(
              [
                "blue",
                "indigo",
                "emerald",
                "amber",
                "rose",
                "violet",
                "slate",
              ] as const
            ).map((tone) => (
              <SquircleIcon key={tone} tone={tone} size="sm">
                <Layers className="h-3.5 w-3.5" />
              </SquircleIcon>
            ))}
          </div>
          <StrutLogo size={18} />
          <DotMatrixLoader size="sm" />
          <StatusIsland
            tone="success"
            title="Live"
            detail="All controls active"
          />
        </div>

        <Separator label="Preferences &amp; Navigation" />

        <div className="flex flex-wrap items-center gap-3">
          <ThemeSwitcher
            value={prefs.theme}
            onChange={prefs.setThemeWithOrigin}
          />
          <AccentPicker value={prefs.accent} onChange={prefs.setAccent} />
          <GlassIntensityPicker value={prefs.glass} onChange={prefs.setGlass} />
          <LocaleSwitcher value={prefs.locale} onChange={prefs.setLocale} />
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
          <SquircleIcon tone="emerald" size="sm">
            <Shield className="h-3.5 w-3.5" />
          </SquircleIcon>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Breadcrumb
            items={[
              { label: "Strut Core HQ", onClick: () => {} },
              { label: "Governance", onClick: () => {} },
              { label: "Design system", current: true },
            ]}
          />
          <SegmentedControl
            value={seg}
            onChange={setSeg}
            options={[
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
        </div>

        <Tabs
          value={tab}
          onChange={setTab}
          variant="underline"
          items={[
            { value: "overview", label: "Overview" },
            { value: "audit", label: "Audit", count: 14 },
            { value: "members", label: "Members", count: 10 },
          ]}
        />

        <ProgressBar value={74} label="Storage quota" showValue />
      </CardContent>
    </Card>
  );
}
