import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  DitherBackground,
  DotMatrixLoader,
  Kbd,
  LiquidGlass,
  OpticalLens,
  ScrollArea,
  SegmentedControl,
  Skeleton,
  StatusIsland,
  type StatusIslandTone,
} from "@strut/ui-web";
import { useState } from "react";

export function LiquidGlassLabTab() {
  const [tone, setTone] = useState<StatusIslandTone>("success");

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          Optical lens studio (6-axis Glisse physics)
        </h2>
        <OpticalLens />
      </section>

      <section className="space-y-3">
        <h2 className="text-section font-semibold text-text-primary">
          Liquid glass chrome variants
        </h2>
        <div className="relative grid gap-4 overflow-hidden rounded-panel border border-border-strong p-5 strut-gradient-midnight md:grid-cols-3">
          <DitherBackground variant="dots" tone="neutral" opacity={0.22} />
          {(
            [
              {
                v: "regular",
                title: "Frosted navigation chrome",
                desc: "Balanced blur and specular rim for sidebars and toolbars.",
                spec: "blur 22px · sat 175%",
              },
              {
                v: "clear",
                title: "See-through media lens",
                desc: "High-clarity translucent surface for media and canvas overlays.",
                spec: "refraction on · clear tint",
              },
              {
                v: "control",
                title: "Interactive control pill",
                desc: "Compact floating chrome with subtle press squash & stretch.",
                spec: "press stretch · pill",
              },
            ] as const
          ).map((item) => (
            <LiquidGlass
              key={item.v}
              variant={item.v}
              refraction
              pressStretch
              className="rounded-panel bg-surface-glass/80 p-4 text-text-primary"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-body font-semibold text-text-primary">
                  {item.title}
                </p>
                <Badge tone="neutral" className="font-mono text-[10px]">
                  {item.v}
                </Badge>
              </div>
              <p className="mt-1.5 text-meta leading-relaxed text-text-secondary">
                {item.desc}
              </p>
              <p className="mt-3 font-mono text-[10px] text-text-muted">
                {item.spec}
              </p>
            </LiquidGlass>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4 p-4">
          <p className="text-body font-semibold text-text-primary">
            ScrollArea edge-blur mask
          </p>
          <ScrollArea
            edgeBlur
            className="h-44 rounded-card border border-border-hairline bg-field p-3"
          >
            <div className="space-y-2 font-mono text-meta text-text-secondary">
              {[
                "01",
                "02",
                "03",
                "04",
                "05",
                "06",
                "07",
                "08",
                "09",
                "10",
                "11",
                "12",
              ].map((num) => (
                <p key={num}>{num} · glass.refraction.tick · 200 OK · 11ms</p>
              ))}
            </div>
          </ScrollArea>
        </Card>

        <Card className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-body font-semibold text-text-primary">
              Status island &amp; craft primitives
            </p>
            <SegmentedControl
              value={tone}
              onChange={setTone}
              options={[
                { value: "idle", label: "Idle" },
                { value: "active", label: "Active" },
                { value: "success", label: "Success" },
                { value: "warning", label: "Warning" },
              ]}
            />
          </div>
          <StatusIsland
            tone={tone}
            title={`System state: ${tone}`}
            detail="p99 latency 11ms · RLS active"
            action={
              <Button size="sm" variant="secondary">
                Inspect
              </Button>
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-hairline pt-3">
            <div className="flex items-center gap-3">
              <DotMatrixLoader size="sm" />
              <DotMatrixLoader size="md" />
              <DotMatrixLoader size="lg" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="rim" size="sm">
                Rim
              </Button>
              <Button variant="glass" size="sm">
                Glass
              </Button>
              <Button variant="primary" size="sm" pill>
                Pill
              </Button>
              <Kbd>⌘K</Kbd>
              <Kbd>⌘B</Kbd>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Skeleton className="h-10 w-full" />
            <CardSkeleton />
          </div>
        </Card>
      </section>
    </div>
  );
}
