import {
  CircleCheck,
  CircleExclamation,
  CircleInfo,
  TriangleExclamation,
} from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";
import { CopyButton } from "../primitives/CopyButton";

export interface BlockquoteProps {
  quote: ReactNode;
  author?: string;
  cite?: string;
  className?: string;
}

export function Blockquote({
  quote,
  author,
  cite,
  className,
}: BlockquoteProps) {
  return (
    <blockquote
      className={cn(
        "rounded-r-card border-l-2 border-accent bg-surface-secondary/60 px-4 py-3 text-body text-text-primary",
        className,
      )}
    >
      <p className="leading-relaxed italic">{quote}</p>
      {author || cite ? (
        <footer className="mt-2 flex flex-wrap items-center gap-2 text-meta text-text-muted">
          {author ? (
            <span className="font-medium text-text-secondary">— {author}</span>
          ) : null}
          {cite ? <cite className="not-italic">({cite})</cite> : null}
        </footer>
      ) : null}
    </blockquote>
  );
}

export interface CalloutProps {
  tone?: "info" | "tip" | "warning" | "danger";
  title: string;
  children: ReactNode;
  className?: string;
}

const CALLOUT_STYLES: Record<NonNullable<CalloutProps["tone"]>, string> = {
  info: "border-info/25 bg-info-soft text-text-primary",
  tip: "border-success/25 bg-success-soft text-text-primary",
  warning: "border-warning/25 bg-warning-soft text-text-primary",
  danger: "border-destructive/25 bg-destructive-soft text-text-primary",
};

const CALLOUT_ICONS: Record<NonNullable<CalloutProps["tone"]>, ReactNode> = {
  info: <CircleInfo className="h-4 w-4 shrink-0 text-info" />,
  tip: <CircleCheck className="h-4 w-4 shrink-0 text-success" />,
  warning: <TriangleExclamation className="h-4 w-4 shrink-0 text-warning" />,
  danger: <CircleExclamation className="h-4 w-4 shrink-0 text-destructive" />,
};

export function Callout({
  tone = "info",
  title,
  children,
  className,
}: CalloutProps) {
  return (
    <div
      className={cn(
        "flex gap-3 rounded-card border p-3.5",
        CALLOUT_STYLES[tone],
        className,
      )}
    >
      <div className="mt-0.5">{CALLOUT_ICONS[tone]}</div>
      <div className="min-w-0 space-y-1">
        <p className="text-body font-semibold">{title}</p>
        <div className="text-meta leading-relaxed text-text-secondary">
          {children}
        </div>
      </div>
    </div>
  );
}

export interface InlineCodeProps {
  children: string;
  copyable?: boolean;
  className?: string;
}

export function InlineCode({
  children,
  copyable = false,
  className,
}: InlineCodeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-control border border-border-hairline bg-surface-secondary px-1.5 py-0.5 font-mono text-[12px] text-text-primary",
        className,
      )}
    >
      <code>{children}</code>
      {copyable ? <CopyButton value={children} className="h-5 w-5" /> : null}
    </span>
  );
}

export interface MarkHighlightProps {
  children: ReactNode;
  tone?: "accent" | "warning" | "success";
  className?: string;
}

const MARK_TONES: Record<NonNullable<MarkHighlightProps["tone"]>, string> = {
  accent: "bg-accent-soft text-accent",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
};

export function MarkHighlight({
  children,
  tone = "accent",
  className,
}: MarkHighlightProps) {
  return (
    <mark
      className={cn(
        "rounded px-1.5 py-0.5 font-medium",
        MARK_TONES[tone],
        className,
      )}
    >
      {children}
    </mark>
  );
}

export interface ProseContainerProps {
  children: ReactNode;
  className?: string;
}

export function ProseContainer({ children, className }: ProseContainerProps) {
  return (
    <article
      className={cn(
        "max-w-[65ch] space-y-3 text-body leading-relaxed text-text-secondary [&_h3]:text-title [&_h3]:font-semibold [&_h3]:text-text-primary",
        className,
      )}
    >
      {children}
    </article>
  );
}
