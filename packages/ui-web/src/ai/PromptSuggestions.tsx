import { cn } from "../foundation/cn";

export interface PromptSuggestionItem {
  label: string;
  prompt: string;
}

export interface PromptSuggestionsProps {
  items: readonly PromptSuggestionItem[];
  onSelect: (prompt: string) => void;
  className?: string;
}

export function PromptSuggestions({
  items,
  onSelect,
  className,
}: PromptSuggestionsProps) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onSelect(item.prompt)}
          className="rounded-full border border-border-hairline bg-surface-elevated px-3 py-1.5 text-meta font-medium text-text-secondary transition-colors hover:border-accent hover:text-text-primary"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
