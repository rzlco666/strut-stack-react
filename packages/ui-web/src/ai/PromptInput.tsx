import { ArrowUp, Stop } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";
import { Button } from "../primitives/Button";

export interface PromptInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  streaming?: boolean;
  onStop?: () => void;
  placeholder?: string;
  leftSlot?: ReactNode;
  className?: string;
}

export function PromptInput({
  value,
  onChange,
  onSubmit,
  streaming = false,
  onStop,
  placeholder = "Ask anything...",
  leftSlot,
  className,
}: PromptInputProps) {
  return (
    <div
      className={cn(
        "rounded-panel border border-border-hairline bg-field p-2.5 shadow-[var(--strut-shadow-well)] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20",
        className,
      )}
    >
      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (!streaming && value.trim()) onSubmit();
          }
        }}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent px-1 text-body text-text-primary placeholder:text-text-muted focus:outline-none"
      />
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border-hairline/60 pt-2">
        <div className="flex items-center gap-1.5">{leftSlot}</div>
        {streaming && onStop ? (
          <Button size="sm" variant="destructive" onClick={onStop}>
            <Stop className="h-3.5 w-3.5" />
            <span>Stop</span>
          </Button>
        ) : (
          <Button
            size="sm"
            variant="primary"
            disabled={!value.trim()}
            onClick={onSubmit}
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>Send</span>
          </Button>
        )}
      </div>
    </div>
  );
}
