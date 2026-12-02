import { useRef } from "react";
import { cn } from "../foundation/cn";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  className?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled,
  className,
}: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length }, (_, i) => ({
    slot: `otp-slot-${i}`,
    char: value[i] ?? "",
  }));

  const updateAt = (idx: number, char: string) => {
    const next = chars.map((c) => c.char);
    next[idx] = char;
    onChange(next.join("").slice(0, length));
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chars.map(({ slot, char: ch }, idx) => (
        <input
          key={slot}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          value={ch}
          aria-label={`Digit ${idx + 1}`}
          onChange={(e) => {
            const clean = e.target.value.replace(/\D/g, "").slice(-1);
            updateAt(idx, clean);
            if (clean && idx < length - 1) refs.current[idx + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !ch && idx > 0) {
              refs.current[idx - 1]?.focus();
            } else if (e.key === "ArrowLeft" && idx > 0) {
              refs.current[idx - 1]?.focus();
            } else if (e.key === "ArrowRight" && idx < length - 1) {
              refs.current[idx + 1]?.focus();
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const pasted = e.clipboardData
              .getData("text")
              .replace(/\D/g, "")
              .slice(0, length);
            if (pasted) {
              onChange(pasted);
              const focusIdx = Math.min(pasted.length, length - 1);
              refs.current[focusIdx]?.focus();
            }
          }}
          className="h-10 w-9 rounded-control border border-border-hairline bg-field text-center font-mono text-[15px] font-semibold tabular-nums text-text-primary shadow-[var(--strut-shadow-well)] transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:opacity-60"
        />
      ))}
    </div>
  );
}
