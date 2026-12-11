import { useState } from "react";
import { cn } from "../../foundation/cn";
import { CopyButton } from "../../primitives/CopyButton";
import { Popover } from "../../primitives/Popover";
import { Slider } from "../primitives/Slider";

export interface ColorPickerProps {
  value: string;
  onChange: (oklch: string) => void;
  label?: string;
  className?: string;
}

const PRESETS = [
  "oklch(0.51 0.22 268)",
  "oklch(0.55 0.2 254)",
  "oklch(0.52 0.15 162)",
  "oklch(0.58 0.17 32)",
  "oklch(0.66 0.16 76)",
  "oklch(0.54 0.17 355)",
  "oklch(0.76 0.11 285)",
  "oklch(0.45 0.015 264)",
] as const;

export function ColorPicker({
  value,
  onChange,
  label = "OKLCH color",
  className,
}: ColorPickerProps) {
  const [l, setL] = useState(55);
  const [c, setC] = useState(18);
  const [h, setH] = useState(268);

  const updateOklch = (nl: number, nc: number, nh: number) => {
    setL(nl);
    setC(nc);
    setH(nh);
    onChange(`oklch(${(nl / 100).toFixed(2)} ${(nc / 100).toFixed(2)} ${nh})`);
  };

  return (
    <Popover
      className="w-64 space-y-3 p-3.5"
      trigger={
        <button
          type="button"
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-control border border-border-hairline bg-field px-3 text-body text-text-primary transition-colors hover:border-border-strong",
            className,
          )}
        >
          <span className="flex items-center gap-2 truncate">
            <span
              className="h-4 w-4 shrink-0 rounded-full border border-border-strong"
              style={{ backgroundColor: value }}
            />
            <span className="truncate font-mono text-meta">{value}</span>
          </span>
          <span className="text-[11px] text-text-muted">{label}</span>
        </button>
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-6 w-6 rounded-control border border-border-strong"
            style={{ backgroundColor: value }}
          />
          <span className="font-mono text-[11px] text-text-primary">
            {value}
          </span>
        </div>
        <CopyButton value={value} label="Copy" />
      </div>

      <div className="space-y-2.5">
        <Slider
          label="Lightness"
          value={l}
          min={20}
          max={95}
          formatValue={(v) => `${v}%`}
          onValueChange={(nl) => updateOklch(nl, c, h)}
        />
        <Slider
          label="Chroma"
          value={c}
          min={0}
          max={30}
          formatValue={(v) => (v / 100).toFixed(2)}
          onValueChange={(nc) => updateOklch(l, nc, h)}
        />
        <Slider
          label="Hue"
          value={h}
          min={0}
          max={360}
          formatValue={(v) => `${v}°`}
          onValueChange={(nh) => updateOklch(l, c, nh)}
        />
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-border-hairline pt-2.5">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-label={p}
            onClick={() => onChange(p)}
            className="h-5 w-5 rounded-full border border-border-strong transition-transform hover:scale-110"
            style={{ backgroundColor: p }}
          />
        ))}
      </div>
    </Popover>
  );
}
