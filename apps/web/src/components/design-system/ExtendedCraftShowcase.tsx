import {
  ActionBar,
  Banner,
  Button,
  CalendarGrid,
  Carousel,
  type CurrencyCode,
  CurrencyInput,
  PhoneInput,
  RangeSlider,
  Rating,
  ResizableSplit,
  ShortcutList,
  Sparkline,
  StatRing,
} from "@strut/ui-web";
import { useState } from "react";
import { ShowcaseCard } from "./ShowcaseCard";

export function ExtendedCraftShowcase() {
  const [rating, setRating] = useState(4);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [amount, setAmount] = useState("1250.00");
  const [code, setCode] = useState("+62");
  const [phone, setPhone] = useState("812 3456 7890");
  const [range, setRange] = useState<[number, number]>([20, 75]);
  const [date, setDate] = useState("2026-12-02");
  const [selected, setSelected] = useState(3);

  return (
    <div className="space-y-4">
      <ShowcaseCard
        title="Enterprise Inputs & Pickers"
        description="Rating, CurrencyInput, PhoneInput, RangeSlider, and CalendarGrid."
      >
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <CurrencyInput
            currency={currency}
            onCurrencyChange={setCurrency}
            amount={amount}
            onAmountChange={setAmount}
          />
          <PhoneInput
            countryCode={code}
            onCountryCodeChange={setCode}
            phone={phone}
            onPhoneChange={setPhone}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          <RangeSlider
            label="Budget range"
            value={range}
            onValueChange={setRange}
          />
          <div className="flex items-center justify-between">
            <span className="text-meta text-text-secondary">Rating</span>
            <Rating value={rating} onChange={setRating} />
          </div>
        </div>
        <CalendarGrid value={date} onChange={setDate} />
      </ShowcaseCard>

      <ShowcaseCard
        title="Data Rings, Sparklines, Carousel & Split"
        description="StatRing, Sparkline, Banner, Carousel, ResizableSplit, ShortcutList, and ActionBar."
      >
        <Banner
          tone="accent"
          title="103 zero-hex components ready for production"
        />
        <div className="flex flex-wrap items-center gap-6">
          <StatRing value={92} label="Uptime" tone="success" />
          <StatRing value={68} label="Quota" tone="accent" />
          <Sparkline data={[12, 18, 15, 24, 29, 34]} tone="success" />
        </div>
        <Carousel>
          {["Slide 01", "Slide 02", "Slide 03", "Slide 04"].map((s) => (
            <div
              key={s}
              className="w-48 shrink-0 snap-start rounded-card border border-border-hairline bg-surface-secondary p-4 text-meta font-medium text-text-primary"
            >
              {s}
            </div>
          ))}
        </Carousel>
        <ResizableSplit
          left={<p className="text-meta text-text-secondary">Left pane</p>}
          right={<p className="text-meta text-text-secondary">Right pane</p>}
        />
        <ShortcutList
          groups={[
            {
              title: "Navigation",
              items: [
                { keys: ["⌘", "K"], label: "Command palette" },
                { keys: ["⌘", "B"], label: "Toggle sidebar" },
              ],
            },
          ]}
        />
        <ActionBar count={selected} onClear={() => setSelected(0)}>
          <Button size="sm" variant="secondary">
            Export
          </Button>
        </ActionBar>
      </ShowcaseCard>
    </div>
  );
}
