import { ACCENTS, type SpringPreset, springs } from "@strut/tokens";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardInner,
  SegmentedControl,
  TextReveal,
} from "@strut/ui-web";
import { m } from "motion/react";
import { useState } from "react";

export function MotionPlayground() {
  const [preset, setPreset] = useState<SpringPreset>("snappy");
  const [toggled, setToggled] = useState(false);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Spring presets</h2>
            <SegmentedControl
              value={preset}
              onChange={setPreset}
              options={[
                { value: "snappy", label: "Snappy" },
                { value: "fluid", label: "Fluid" },
                { value: "gentle", label: "Gentle" },
              ]}
            />
          </div>
          <div className="flex items-center gap-4">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setToggled((v) => !v)}
            >
              Trigger spring
            </Button>
            <m.div
              animate={{ x: toggled ? 120 : 0, scale: toggled ? 1.08 : 1 }}
              transition={springs[preset]}
              className="h-8 w-8 rounded-xl bg-accent"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <p className="mb-2 text-xs font-semibold text-text-muted">
              Concentric radius (16px outer / 10px inner)
            </p>
            <CardInner>
              <TextReveal text="Tactile glass & concentric geometry" />
            </CardInner>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-meta font-semibold text-text-muted">
              11 Adaptive accents
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ACCENTS.map((acc) => (
                <div key={acc} data-accent={acc}>
                  <Badge tone="accent" className="capitalize">
                    {acc}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
