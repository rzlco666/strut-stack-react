import { Eye, EyeSlash } from "@gravity-ui/icons";
import { useId, useState } from "react";
import { cn } from "../../foundation/cn";
import { CopyButton } from "../../primitives/CopyButton";

export interface PinGridProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  masked?: boolean;
  className?: string;
}

export function PinGrid({
  length = 4,
  value,
  onChange,
  masked = false,
  className,
}: PinGridProps) {
  const baseId = useId();
  const slots = Array.from({ length }, (_, idx) => `${baseId}-slot-${idx}`);

  const handleDigit = (idx: number, raw: string) => {
    const char = raw.replace(/\D/g, "").slice(-1);
    const chars = value.split("");
    chars[idx] = char;
    onChange(chars.join("").slice(0, length));
  };

  return (
    <div
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-2",
        className,
      )}
    >
      {slots.map((slotId, idx) => (
        <input
          key={slotId}
          type={masked ? "password" : "text"}
          inputMode="numeric"
          maxLength={1}
          aria-label={`PIN digit ${idx + 1}`}
          value={value[idx] ?? ""}
          onChange={(e) => handleDigit(idx, e.target.value)}
          className="h-10 w-10 rounded-control border border-border-hairline bg-field text-center font-mono text-body font-semibold text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
      ))}
    </div>
  );
}

export interface CronInputProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const CRON_PRESETS = [
  { label: "Hourly", value: "0 * * * *" },
  { label: "Daily", value: "0 9 * * *" },
  { label: "Weekly", value: "0 9 * * 1" },
] as const;

export function CronInput({ value, onChange, className }: CronInputProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Cron expression"
        className="h-9 w-full rounded-control border border-border-hairline bg-field px-3 font-mono text-meta text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      />
      <div className="flex flex-wrap gap-1.5">
        {CRON_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.value)}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
              value === preset.value
                ? "border-accent/30 bg-accent-soft text-accent"
                : "border-border-hairline bg-surface-secondary text-text-secondary hover:text-text-primary",
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface UrlInputProps {
  value: string;
  onChange: (value: string) => void;
  protocol?: "https://" | "http://";
  placeholder?: string;
  className?: string;
}

export function UrlInput({
  value,
  onChange,
  protocol = "https://",
  placeholder = "app.strut.dev",
  className,
}: UrlInputProps) {
  return (
    <div
      className={cn(
        "flex h-9 w-full items-center overflow-hidden rounded-control border border-border-hairline bg-field focus-within:ring-2 focus-within:ring-accent/40",
        className,
      )}
    >
      <span className="shrink-0 border-r border-border-hairline bg-surface-secondary px-2.5 py-2 font-mono text-meta text-text-muted">
        {protocol}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="URL"
        className="min-w-0 flex-1 bg-transparent px-2.5 text-meta text-text-primary placeholder:text-text-muted focus:outline-none"
      />
    </div>
  );
}

export interface SlugInputProps {
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  placeholder?: string;
  className?: string;
}

export function SlugInput({
  value,
  onChange,
  prefix = "/projects/",
  placeholder = "my-workspace",
  className,
}: SlugInputProps) {
  const normalize = (raw: string) =>
    raw
      .toLowerCase()
      .replace(/[^a-z0-9-\s]/g, "")
      .replace(/\s+/g, "-");

  return (
    <div
      className={cn(
        "flex h-9 w-full items-center overflow-hidden rounded-control border border-border-hairline bg-field focus-within:ring-2 focus-within:ring-accent/40",
        className,
      )}
    >
      <span className="shrink-0 border-r border-border-hairline bg-surface-secondary px-2.5 py-2 font-mono text-meta text-text-muted">
        {prefix}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(normalize(e.target.value))}
        placeholder={placeholder}
        aria-label="Slug"
        className="min-w-0 flex-1 bg-transparent px-2.5 font-mono text-meta text-text-primary placeholder:text-text-muted focus:outline-none"
      />
    </div>
  );
}

export interface SecretFieldProps {
  value: string;
  label?: string;
  className?: string;
}

export function SecretField({ value, label, className }: SecretFieldProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div
      className={cn(
        "flex h-9 w-full items-center justify-between gap-2 rounded-control border border-border-hairline bg-field px-2.5",
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate font-mono text-meta text-text-primary">
        {revealed ? value : "•".repeat(Math.min(18, Math.max(8, value.length)))}
      </span>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          aria-label={
            revealed
              ? `Hide ${label ?? "secret"}`
              : `Reveal ${label ?? "secret"}`
          }
          className="inline-flex h-6 w-6 items-center justify-center rounded text-text-muted hover:bg-surface-secondary hover:text-text-primary"
        >
          {revealed ? (
            <EyeSlash className="h-3.5 w-3.5" />
          ) : (
            <Eye className="h-3.5 w-3.5" />
          )}
        </button>
        <CopyButton value={value} className="h-6 w-6" />
      </div>
    </div>
  );
}
