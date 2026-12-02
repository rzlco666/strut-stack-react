import {
  AlertBanner,
  Badge,
  Card,
  CardSkeleton,
  DotMatrixLoader,
  EmptyState,
  Meter,
  ProgressBar,
  Skeleton,
  Slider,
  Spinner,
  StatusIsland,
  StatusPill,
  TrendChip,
} from "@strut/ui-web";
import { useState } from "react";

export function FeedbackStatusShowcase() {
  const [cpu, setCpu] = useState(68);

  return (
    <Card className="space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-3">
          <Spinner variant="ios" size="xs" />
          <Spinner variant="ios" size="sm" />
          <Spinner variant="ios" size="md" tone="accent" />
          <Spinner variant="ios" size="lg" />
        </div>
        <div className="flex items-center gap-3">
          <Spinner variant="ring" size="sm" />
          <Spinner variant="ring" size="md" tone="accent" />
          <Spinner variant="dots" tone="accent" />
        </div>
        <div className="flex items-center gap-3">
          <DotMatrixLoader size="sm" />
          <DotMatrixLoader size="md" />
        </div>
      </div>

      <div className="grid gap-4 @md:grid-cols-2">
        <div className="space-y-3">
          <Meter
            label="CPU load (replaces native &lt;meter&gt;)"
            value={cpu}
            low={50}
            high={85}
          />
          <Slider
            label="Adjust meter value"
            value={cpu}
            min={0}
            max={100}
            onValueChange={setCpu}
          />
        </div>
        <div className="space-y-3">
          <ProgressBar label="Storage quota" value={74} showValue />
          <StatusIsland
            tone="success"
            title="All systems operational"
            detail="p99 latency 11ms"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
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
        <TrendChip value="+14.2%" direction="up" />
        <TrendChip value="-1.8%" direction="down" />
      </div>

      <AlertBanner
        tone="info"
        title="Zero native browser feedback controls"
        description="Every spinner, meter, progress bar, and alert uses semantic OKLCH tokens."
      />

      <div className="grid gap-4 @md:grid-cols-2">
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <CardSkeleton />
        </div>
        <EmptyState
          title="No matching records"
          description="Try clearing your search or switching workspace."
        />
      </div>
    </Card>
  );
}
