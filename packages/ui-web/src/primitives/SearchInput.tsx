import { Magnifier, Xmark } from "@gravity-ui/icons";
import type { InputHTMLAttributes } from "react";
import { cn } from "../foundation/cn";
import { Kbd } from "./Kbd";

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  showShortcut?: boolean;
}

export function SearchInput({
  value,
  onChange,
  showShortcut = false,
  placeholder = "Search...",
  className,
  ...props
}: SearchInputProps) {
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/i.test(navigator.platform);
  const shortcut = isMac ? "⌘K" : "Ctrl K";

  return (
    <div className={cn("relative flex items-center", className)}>
      <Magnifier className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-9 w-full rounded-lg bg-field pl-9 text-[13px] text-text-primary placeholder:text-text-muted border border-border-hairline focus:border-border-strong focus:outline-none focus:ring-2 focus:ring-accent/35 transition-[background-color,border-color,box-shadow] duration-150",
          showShortcut ? "pr-14" : "pr-8",
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 rounded-md p-0.5 text-text-muted hover:text-text-primary transition-colors"
        >
          <Xmark className="h-3.5 w-3.5" />
        </button>
      ) : showShortcut ? (
        <Kbd className="pointer-events-none absolute right-2.5">{shortcut}</Kbd>
      ) : null}
    </div>
  );
}
