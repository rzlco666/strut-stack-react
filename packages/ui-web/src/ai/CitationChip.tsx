import { cn } from "../foundation/cn";
import { HoverCard } from "../primitives/HoverCard";

export interface CitationChipProps {
  index: number;
  title: string;
  url?: string;
  excerpt?: string;
  className?: string;
}

export function CitationChip({
  index,
  title,
  url,
  excerpt,
  className,
}: CitationChipProps) {
  return (
    <HoverCard
      trigger={
        <button
          type="button"
          className={cn(
            "inline-flex h-5 items-center gap-1 rounded-full border border-border-hairline bg-surface-secondary px-2 font-mono text-[10px] font-medium text-text-secondary transition-colors hover:border-accent hover:text-accent",
            className,
          )}
        >
          <span>[{index}]</span>
          <span className="max-w-[120px] truncate font-sans">{title}</span>
        </button>
      }
    >
      <div className="space-y-1">
        <p className="text-meta font-semibold text-text-primary">{title}</p>
        {excerpt ? (
          <p className="text-[11px] leading-relaxed text-text-secondary">
            {excerpt}
          </p>
        ) : null}
        {url ? (
          <p className="truncate font-mono text-[10px] text-accent">{url}</p>
        ) : null}
      </div>
    </HoverCard>
  );
}
