import { CreditCard, Minus, Plus } from "@gravity-ui/icons";
import { cn } from "../../foundation/cn";

export interface StepperInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  className?: string;
}

export function StepperInput({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  label,
  className,
}: StepperInputProps) {
  return (
    <div
      className={cn(
        "inline-flex h-9 items-center overflow-hidden rounded-control border border-border-hairline bg-field",
        className,
      )}
    >
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        aria-label={`Decrease ${label ?? "value"}`}
        className="inline-flex h-full w-8 items-center justify-center text-text-secondary hover:bg-surface-secondary disabled:opacity-40"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-10 px-2 text-center font-mono text-meta font-semibold tabular-nums text-text-primary">
        {value}
      </span>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        aria-label={`Increase ${label ?? "value"}`}
        className="inline-flex h-full w-8 items-center justify-center text-text-secondary hover:bg-surface-secondary disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export interface ChipSelectOption {
  value: string;
  label: string;
}

export interface ChipSelectProps {
  options: readonly ChipSelectOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  className?: string;
}

export function ChipSelect({
  options,
  value,
  onChange,
  multiple = true,
  className,
}: ChipSelectProps) {
  const toggle = (itemValue: string) => {
    const exists = value.includes(itemValue);
    if (multiple) {
      onChange(
        exists ? value.filter((v) => v !== itemValue) : [...value, itemValue],
      );
    } else {
      onChange(exists ? [] : [itemValue]);
    }
  };

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((opt) => {
        const selected = value.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(opt.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-meta font-medium transition-colors",
              selected
                ? "border-accent/30 bg-accent-soft text-accent"
                : "border-border-hairline bg-surface-secondary text-text-secondary hover:text-text-primary",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export interface DurationValue {
  hours: number;
  minutes: number;
  seconds?: number;
}

export interface DurationInputProps {
  hours: number;
  minutes: number;
  seconds?: number;
  onChange: (next: DurationValue) => void;
  className?: string;
}

export function DurationInput({
  hours,
  minutes,
  seconds,
  onChange,
  className,
}: DurationInputProps) {
  const clamp = (val: string, max: number) => {
    const parsed = Number.parseInt(val || "0", 10);
    if (Number.isNaN(parsed)) return 0;
    return Math.min(max, Math.max(0, parsed));
  };

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center gap-1 rounded-control border border-border-hairline bg-field px-2.5 font-mono text-meta",
        className,
      )}
    >
      <input
        type="number"
        min={0}
        max={99}
        aria-label="Hours"
        value={hours}
        onChange={(e) =>
          onChange({
            hours: clamp(e.target.value, 99),
            minutes,
            ...(seconds !== undefined ? { seconds } : {}),
          })
        }
        className="w-9 bg-transparent text-center text-text-primary focus:outline-none"
      />
      <span className="text-text-muted">h</span>
      <input
        type="number"
        min={0}
        max={59}
        aria-label="Minutes"
        value={minutes}
        onChange={(e) =>
          onChange({
            hours,
            minutes: clamp(e.target.value, 59),
            ...(seconds !== undefined ? { seconds } : {}),
          })
        }
        className="w-9 bg-transparent text-center text-text-primary focus:outline-none"
      />
      <span className="text-text-muted">m</span>
      {seconds !== undefined ? (
        <>
          <input
            type="number"
            min={0}
            max={59}
            aria-label="Seconds"
            value={seconds}
            onChange={(e) =>
              onChange({ hours, minutes, seconds: clamp(e.target.value, 59) })
            }
            className="w-9 bg-transparent text-center text-text-primary focus:outline-none"
          />
          <span className="text-text-muted">s</span>
        </>
      ) : null}
    </div>
  );
}

export interface CreditCardInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function CreditCardInput({
  value,
  onChange,
  placeholder = "4242 4242 4242 4242",
  className,
}: CreditCardInputProps) {
  const formatCard = (raw: string) =>
    raw
      .replace(/\D/g, "")
      .slice(0, 16)
      .replace(/(\d{4})(?=\d)/g, "$1 ");

  const hint = value.startsWith("4")
    ? "Visa"
    : value.startsWith("5")
      ? "Mastercard"
      : "Card";

  return (
    <div
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-control border border-border-hairline bg-field px-2.5 focus-within:ring-2 focus-within:ring-accent/40",
        className,
      )}
    >
      <CreditCard className="h-4 w-4 shrink-0 text-text-muted" />
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(formatCard(e.target.value))}
        placeholder={placeholder}
        aria-label="Card number"
        className="min-w-0 flex-1 bg-transparent font-mono text-meta text-text-primary placeholder:text-text-muted focus:outline-none"
      />
      <span className="shrink-0 font-mono text-[10px] uppercase text-text-muted">
        {hint}
      </span>
    </div>
  );
}
