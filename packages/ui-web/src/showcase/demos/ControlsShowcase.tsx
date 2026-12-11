import { Layers, Palette, Shield } from "@gravity-ui/icons";
import {
  AccentPicker,
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardContent,
  CopyButton,
  GlassIntensityPicker,
  Kbd,
  LocaleSwitcher,
  ProgressBar,
  Separator,
  Spinner,
  StatusPill,
  StrutLogo,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { lazy, Suspense } from "react";
import { StatusIsland } from "../../primitives/StatusIsland";
import { DotMatrixLoader, SquircleIcon, TrendChip } from "../entry";
import type { ShowcaseDemoPreferences } from "./preferences";

const WorkbenchMidBundle = lazy(() =>
  import("./WorkbenchShowcases").then((m) => ({
    default: m.WorkbenchMidBundle,
  })),
);

export function ControlsShowcase({
  preferences,
}: {
  preferences: ShowcaseDemoPreferences;
}) {
  const { toast } = useToast();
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
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <CopyButton value="STR-0042" label="Copy ID" />
        </div>

        <Separator />

        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status="active" />
          <StatusPill status="pending" />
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
            {(["blue", "indigo", "emerald"] as const).map((tone) => (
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
            value={preferences.theme}
            onChange={preferences.setThemeWithOrigin}
          />
          <AccentPicker
            value={preferences.accent}
            onChange={preferences.setAccent}
          />
          <GlassIntensityPicker
            value={preferences.glass}
            onChange={preferences.setGlass}
          />
          <LocaleSwitcher
            value={preferences.locale}
            onChange={preferences.setLocale}
          />
          <SquircleIcon tone="indigo" size="sm">
            <Palette className="h-3.5 w-3.5" />
          </SquircleIcon>
          <SquircleIcon tone="emerald" size="sm">
            <Shield className="h-3.5 w-3.5" />
          </SquircleIcon>
        </div>

        <ProgressBar value={74} label="Storage quota" showValue />
      </CardContent>
    </Card>
  );
}

export function ComponentsWorkbench({
  preferences,
  section,
}: {
  preferences: ShowcaseDemoPreferences;
  section?: string | undefined;
}) {
  const showAll = !section || section === "all-components";
  return (
    <div className="space-y-4">
      {showAll || section === "controls" ? (
        <ControlsShowcase preferences={preferences} />
      ) : null}
      {showAll || section !== "controls" ? (
        <Suspense
          fallback={
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          }
        >
          <WorkbenchMidBundle section={section} />
        </Suspense>
      ) : null}
    </div>
  );
}
