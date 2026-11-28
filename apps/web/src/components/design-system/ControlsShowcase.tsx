import {
  AvatarGroup,
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CopyButton,
  Kbd,
  ProgressBar,
  SegmentedControl,
  Separator,
  StatusPill,
  Tabs,
  TrendChip,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";

export function ControlsShowcase() {
  const { toast } = useToast();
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
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <CopyButton value="STR-0042" label="Copy ID" />
        </div>

        <Separator />

        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status="active" />
          <StatusPill status="pending" />
          <StatusPill status="critical" />
          <Badge tone="accent" dot>
            Enterprise
          </Badge>
          <TrendChip value="+12.4%" direction="up" />
          <Kbd>Ctrl K</Kbd>
          <AvatarGroup
            items={[{ name: "Aria" }, { name: "Liam" }, { name: "Nadia" }]}
          />
        </div>

        <Separator label="Navigation & Switching" />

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
