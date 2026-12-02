import {
  Accordion,
  AlertBanner,
  AreaSparkChart,
  CapsuleBarChart,
  Card,
  DiffViewer,
  DonutChart,
  EmptyState,
  FileTree,
  HorizontalBarList,
  KpiCard,
  MetricStrip,
  Stepper,
  Timeline,
} from "@strut/ui-web";

export function DataShowcase() {
  return (
    <div className="space-y-4">
      <MetricStrip
        items={[
          { label: "Components", value: "50+", detail: "100% Base UI + OKLCH" },
          { label: "Native controls", value: "0", detail: "Custom styled" },
          { label: "Contrast", value: "AAA", detail: "Obsidian & Porcelain" },
          { label: "Focus clip", value: "0", detail: "Padded scroll areas" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
        <KpiCard
          title="Revenue"
          value="$228,441"
          tone="accent"
          sparkline={[14, 19, 16, 28, 34]}
          trend={{ value: "+8.2%", direction: "up" }}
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

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
        <Card className="p-4">
          <p className="mb-2 text-meta font-medium text-text-muted">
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
          <p className="mb-2 text-meta font-medium text-text-muted">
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
        <Card className="space-y-4 p-4">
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

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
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
                  { id: "ui-web", name: "ui-web", meta: "42 components" },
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
    </div>
  );
}
