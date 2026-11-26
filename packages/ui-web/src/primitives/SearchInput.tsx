import { Search, X } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { cn } from "../foundation/cn";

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
  const shortcut = isMac ? "⌘ K" : "Ctrl K";

  return (
    <div className={cn("relative flex items-center", className)}>
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-xl bg-surface-elevated pl-9 pr-16 text-sm text-text-primary placeholder:text-text-muted border border-black/8 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent/40"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 rounded-md p-0.5 text-text-muted hover:text-text-primary"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : showShortcut ? (
        <kbd className="pointer-events-none absolute right-2.5 rounded-md border border-border-hairline bg-surface px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  );
}
