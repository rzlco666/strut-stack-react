import { Gear, House, Layers } from "@gravity-ui/icons";
import {
  AspectBox,
  BrowserFrame,
  Card,
  ChipSelect,
  CreditCardInput,
  CronInput,
  DeviceMockup,
  DividerWithAction,
  DurationInput,
  FloatingDock,
  GlassCard,
  InsetPanel,
  PinGrid,
  RibbonBanner,
  SecretField,
  SectionHeader,
  SlugInput,
  StepperInput,
  UrlInput,
} from "@strut/ui-web";
import { useState } from "react";

export function InputsSurfacesShowcase() {
  const [pin, setPin] = useState("4281");
  const [cron, setCron] = useState("0 9 * * *");
  const [url, setUrl] = useState("app.strut.dev");
  const [slug, setSlug] = useState("design-system");
  const [qty, setQty] = useState(3);
  const [chips, setChips] = useState<string[]>(["react", "oklch"]);
  const [dur, setDur] = useState<{
    hours: number;
    minutes: number;
    seconds?: number;
  }>({
    hours: 1,
    minutes: 30,
  });
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [dock, setDock] = useState("home");

  return (
    <Card className="space-y-6 p-4 @sm:p-5">
      <RibbonBanner
        label="All 18 structured inputs &amp; surface frames are zero-hex"
        tone="accent"
      />

      <SectionHeader
        eyebrow="Inputs &amp; Surfaces"
        title="Structured controls"
        description="PIN grids, cron presets, slug normalization, and interactive surfaces."
      />

      <div className="grid gap-4 @md:grid-cols-2">
        <InsetPanel title="PIN &amp; Stepper">
          <div className="flex flex-wrap items-center gap-3">
            <PinGrid value={pin} onChange={setPin} />
            <StepperInput
              value={qty}
              onChange={setQty}
              min={1}
              max={20}
              label="Seats"
            />
          </div>
        </InsetPanel>
        <InsetPanel title="Duration &amp; Secret">
          <div className="space-y-2.5">
            <DurationInput
              hours={dur.hours}
              minutes={dur.minutes}
              onChange={setDur}
            />
            <SecretField value="sk_live_strut_99481" label="API key" />
          </div>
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
          { value: "rls", label: "Postgres RLS" },
        ]}
        value={chips}
        onChange={setChips}
      />

      <DividerWithAction label="Surface frames" />

      <div className="grid gap-4 @md:grid-cols-2">
        <BrowserFrame url="https://app.strut.dev/dashboard">
          <GlassCard title="GlassCard" subtitle="Layered optical surface">
            <AspectBox
              ratio="21/9"
              className="flex items-center justify-center p-2"
            >
              <span className="font-mono text-meta text-text-muted">
                21:9 AspectBox
              </span>
            </AspectBox>
          </GlassCard>
        </BrowserFrame>
        <DeviceMockup label="320px device frame">
          <div className="flex justify-center">
            <FloatingDock
              items={[
                {
                  id: "home",
                  label: "Home",
                  icon: <House className="h-3.5 w-3.5" />,
                  active: dock === "home",
                  onClick: () => setDock("home"),
                },
                {
                  id: "layers",
                  label: "Layers",
                  icon: <Layers className="h-3.5 w-3.5" />,
                  active: dock === "layers",
                  onClick: () => setDock("layers"),
                },
                {
                  id: "gear",
                  label: "Settings",
                  icon: <Gear className="h-3.5 w-3.5" />,
                  active: dock === "gear",
                  onClick: () => setDock("gear"),
                },
              ]}
            />
          </div>
        </DeviceMockup>
      </div>
    </Card>
  );
}
