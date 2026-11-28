import {
  ChartColumn,
  Database,
  Layers,
  Palette,
  Pulse,
  Shield,
} from "@gravity-ui/icons";
import {
  AvatarGroup,
  Badge,
  CapsuleBarChart,
  ConcentricFrame,
  ConcentricInner,
  Kbd,
  KpiCard,
  StatusPill,
  Timeline,
} from "@strut/ui-web";
import { useT } from "../../lib/preferences";

export function ComponentShowcaseGrid() {
  const { t } = useT();

  return (
    <section id="components" className="mx-auto max-w-5xl px-4 py-12">
      <div className="mb-8 max-w-xl">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-text-primary md:text-3xl">
          {t("landing.designSystem")}
        </h2>
        <p className="mt-2 text-sm text-text-secondary">
          Enterprise KPI cards, semantic OKLCH charts, DataGrid, RBAC, and
          timeline primitives.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <KpiCard
              title="Revenue"
              value="$228,441"
              tone="accent"
              trend={{ value: "+8.2%", direction: "up" }}
              sparkline={[14, 18, 17, 23, 25, 31, 35]}
              footer="Monthly recurring"
            />
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                KPI & Sparklines
              </span>
              <Pulse className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>

        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <div className="rounded-xl border border-border-hairline bg-surface-elevated p-3">
              <CapsuleBarChart
                height={108}
                data={[
                  { label: "Ops", value: 18 },
                  { label: "Eng", value: 24 },
                  { label: "Fin", value: 15 },
                  { label: "Sec", value: 21 },
                ]}
              />
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                Capsule Analytics
              </span>
              <ChartColumn className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>

        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <div className="space-y-2 rounded-xl border border-border-hairline bg-surface-elevated p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-text-muted">REC-204</span>
                <StatusPill status="active" />
                <span className="tabular-nums font-medium text-text-primary">
                  $12,400
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-text-muted">REC-203</span>
                <StatusPill status="high" />
                <span className="tabular-nums font-medium text-text-primary">
                  $8,900
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px] text-text-muted">
                <span>Jump to route</span>
                <Kbd>⌘K</Kbd>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                DataGrid & Command
              </span>
              <Database className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>

        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <div className="space-y-3 rounded-xl border border-border-hairline bg-surface-elevated p-3.5">
              <AvatarGroup
                items={[
                  { name: "Elena Rostova" },
                  { name: "Marcus Thorne" },
                  { name: "Nadia Patel" },
                  { name: "Liam Chen" },
                  { name: "Aria Vance" },
                ]}
              />
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="success" dot>
                  super_admin
                </Badge>
                <Badge tone="accent" dot>
                  manager
                </Badge>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                RBAC & Teams
              </span>
              <Shield className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>

        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <div className="rounded-xl border border-border-hairline bg-surface-elevated p-2">
              <Timeline
                items={[
                  {
                    id: "1",
                    time: "2m ago",
                    title: "Role policy updated",
                    tone: "accent",
                  },
                  {
                    id: "2",
                    time: "1h ago",
                    title: "Audit CSV exported",
                    tone: "success",
                  },
                ]}
              />
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                Timeline & Audit
              </span>
              <Layers className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>

        <ConcentricFrame>
          <ConcentricInner className="p-4">
            <div className="space-y-2 rounded-xl border border-border-hairline bg-surface-elevated p-3">
              <div className="grid grid-cols-4 gap-1.5">
                <div className="h-7 rounded-md bg-surface border border-border-hairline" />
                <div className="h-7 rounded-md bg-surface-elevated border border-border-hairline" />
                <div className="h-7 rounded-md bg-surface-secondary border border-border-hairline" />
                <div className="h-7 rounded-md bg-surface-tertiary border border-border-hairline" />
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                <div className="h-3 rounded-full bg-chart-1" />
                <div className="h-3 rounded-full bg-chart-2" />
                <div className="h-3 rounded-full bg-chart-3" />
                <div className="h-3 rounded-full bg-chart-4" />
                <div className="h-3 rounded-full bg-chart-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-text-primary">
                OKLCH Token Engine
              </span>
              <Palette className="h-3.5 w-3.5 text-text-muted" />
            </div>
          </ConcentricInner>
        </ConcentricFrame>
      </div>
    </section>
  );
}
