import { Clock } from "@gravity-ui/icons";
import { cn } from "../../foundation/cn";
import { Button } from "../../primitives/Button";
import { Popover } from "../../primitives/Popover";

export interface TimePickerProps {
  value?: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = [
  "00",
  "05",
  "10",
  "15",
  "20",
  "25",
  "30",
  "35",
  "40",
  "45",
  "50",
  "55",
] as const;

export function TimePicker({
  value,
  onChange,
  placeholder = "Select time",
  disabled = false,
  className,
}: TimePickerProps) {
  const [hh, mm] = (value ?? "09:00").split(":");
  const activeH = hh ?? "09";
  const activeM = mm ?? "00";

  return (
    <Popover
      className="w-56 p-3"
      trigger={
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9 w-full items-center justify-between rounded-control border border-border-hairline bg-field px-3 text-body transition-colors hover:border-border-strong disabled:opacity-50",
            value ? "text-text-primary" : "text-text-muted",
            className,
          )}
        >
          <span className="font-mono tabular-nums">{value ?? placeholder}</span>
          <Clock className="h-3.5 w-3.5 text-text-muted" />
        </button>
      }
    >
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div className="h-40 space-y-0.5 overflow-y-auto pr-1 strut-scrollbar">
            {HOURS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onChange(`${h}:${activeM}`)}
                className={cn(
                  "w-full rounded-control px-2 py-1 text-left font-mono text-meta transition-colors",
                  activeH === h
                    ? "bg-primary-bg text-primary-fg"
                    : "text-text-secondary hover:bg-surface-secondary",
                )}
              >
                {h}
              </button>
            ))}
          </div>
          <div className="h-40 space-y-0.5 overflow-y-auto pr-1 strut-scrollbar">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange(`${activeH}:${m}`)}
                className={cn(
                  "w-full rounded-control px-2 py-1 text-left font-mono text-meta transition-colors",
                  activeM === m
                    ? "bg-primary-bg text-primary-fg"
                    : "text-text-secondary hover:bg-surface-secondary",
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border-hairline pt-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              const now = new Date();
              const h = String(now.getHours()).padStart(2, "0");
              const m = String(Math.floor(now.getMinutes() / 5) * 5).padStart(
                2,
                "0",
              );
              onChange(`${h}:${m}`);
            }}
          >
            Now
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange(undefined)}>
            Clear
          </Button>
        </div>
      </div>
    </Popover>
  );
}
