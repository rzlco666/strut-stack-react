import {
  AuditRow,
  Blockquote,
  Callout,
  Card,
  ChangelogEntry,
  DefinitionList,
  FigureCaption,
  FootnoteRef,
  HealthGrid,
  HeatmapRow,
  InlineCode,
  LatencyBadge,
  LogLine,
  MarkHighlight,
  MetricDelta,
  ProseContainer,
  PulseDot,
  QuotaMeter,
  ReadingTime,
  SeverityPill,
  UptimeStrip,
} from "@strut/ui-web";

const UPTIME_DAYS = Array.from({ length: 18 }, (_, i) => ({
  id: `day-${i + 1}`,
  status: i === 11 ? ("degraded" as const) : ("up" as const),
}));

const HEATMAP_CELLS = Array.from({ length: 12 }, (_, i) => ({
  id: `cell-${i + 1}`,
  level: (i % 5) as 0 | 1 | 2 | 3 | 4,
}));

export function EditorialTelemetryShowcase() {
  return (
    <Card className="space-y-6 p-4 @sm:p-5">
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
          Strut enforces{" "}
          <MarkHighlight tone="accent">zero-hex OKLCH</MarkHighlight> tokens and{" "}
          <InlineCode copyable>bun run check:hex</InlineCode> across all
          packages.
          <FootnoteRef index={1} note="Verified in CI" className="ml-2" />
        </p>
      </ProseContainer>

      <div className="grid gap-4 @md:grid-cols-2">
        <Blockquote
          quote="Design systems should eliminate native browser inconsistencies by default."
          author="Strut Stack"
          cite="v2.4 spec"
        />
        <Callout tone="tip" title="Container queries">
          Components adapt to their parent container width, not just the
          viewport.
        </Callout>
      </div>

      <div className="grid gap-4 @md:grid-cols-2">
        <ChangelogEntry
          version="v2.4.0"
          date="2026-12-02"
          tag="Latest"
          items={[
            "Added 47 editorial, telemetry, input, surface, and SaaS blocks",
            "Compact Pagination on narrow frames",
          ]}
        />
        <DefinitionList
          items={[
            {
              term: "Color space",
              description: "OKLCH 4-layer semantic tokens",
            },
            { term: "Primitives", description: "150 zero-hex components" },
          ]}
        />
      </div>

      <FigureCaption
        caption="Figure 1 · Responsive telemetry preview"
        credit="Strut UI"
      >
        <div className="p-3">
          <UptimeStrip days={UPTIME_DAYS} uptimePercent="99.98%" />
        </div>
      </FigureCaption>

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
          { id: "db", name: "Postgres RLS", status: "healthy", latencyMs: 22 },
        ]}
      />

      <HeatmapRow label="Activity" cells={HEATMAP_CELLS} />

      <div className="space-y-2">
        <LogLine
          timestamp="14:20:01"
          level="info"
          source="api"
          message="Workspace switch verified"
        />
        <AuditRow
          actor="Aria"
          action="updated"
          target="rbac.policy"
          timestamp="2m ago"
          status="success"
        />
      </div>
    </Card>
  );
}
