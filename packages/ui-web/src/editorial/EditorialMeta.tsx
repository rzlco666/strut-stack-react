import { Clock } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";
import { Badge } from "../primitives/Badge";

export interface ChangelogEntryProps {
  version: string;
  date: string;
  tag?: string;
  items: readonly string[];
  className?: string;
}

export function ChangelogEntry({
  version,
  date,
  tag,
  items,
  className,
}: ChangelogEntryProps) {
  return (
    <div
      className={cn(
        "space-y-2.5 rounded-card border border-border-hairline bg-surface-elevated p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-body font-semibold text-text-primary">
            {version}
          </span>
          {tag ? <Badge tone="accent">{tag}</Badge> : null}
        </div>
        <span className="font-mono text-meta text-text-muted">{date}</span>
      </div>
      <ul className="list-disc space-y-1 pl-4 text-meta text-text-secondary">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export interface DefinitionListProps {
  items: readonly { term: string; description: ReactNode }[];
  className?: string;
}

export function DefinitionList({ items, className }: DefinitionListProps) {
  return (
    <dl
      className={cn(
        "divide-y divide-border-hairline rounded-card border border-border-hairline bg-surface-elevated",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.term}
          className="grid gap-1 px-4 py-2.5 @sm:grid-cols-[140px_1fr] @sm:gap-4"
        >
          <dt className="text-meta font-medium text-text-muted">{item.term}</dt>
          <dd className="text-body text-text-primary">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface FigureCaptionProps {
  caption: string;
  credit?: string;
  children: ReactNode;
  className?: string;
}

export function FigureCaption({
  caption,
  credit,
  children,
  className,
}: FigureCaptionProps) {
  return (
    <figure className={cn("space-y-2", className)}>
      <div className="overflow-hidden rounded-card border border-border-hairline bg-surface-secondary">
        {children}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-meta text-text-muted">
        <span>{caption}</span>
        {credit ? (
          <span className="font-mono text-[11px]">{credit}</span>
        ) : null}
      </figcaption>
    </figure>
  );
}

export interface FootnoteRefProps {
  index: number;
  note: string;
  className?: string;
}

export function FootnoteRef({ index, note, className }: FootnoteRefProps) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 text-meta text-text-secondary",
        className,
      )}
    >
      <sup className="rounded bg-accent-soft px-1 font-mono text-[10px] font-semibold text-accent">
        {index}
      </sup>
      <span>{note}</span>
    </span>
  );
}

export interface ReadingTimeProps {
  minutes: number;
  words?: number;
  className?: string;
}

export function ReadingTime({ minutes, words, className }: ReadingTimeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-meta text-text-muted",
        className,
      )}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>{minutes} min read</span>
      {words !== undefined ? (
        <span>· {words.toLocaleString()} words</span>
      ) : null}
    </span>
  );
}
