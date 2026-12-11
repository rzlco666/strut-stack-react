import { ArrowUp, ChevronDown, Stop } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { cn } from "../../foundation/cn";
import { Avatar } from "../../primitives/Avatar";
import { Badge } from "../../primitives/Badge";
import { Button } from "../../primitives/Button";
import { HoverCard } from "../../primitives/HoverCard";
import { Spinner } from "../../primitives/Spinner";
import { Collapsible } from "../primitives/Collapsible";

export interface ChatMessageProps {
  sender: "user" | "assistant";
  content: ReactNode;
  timestamp?: string;
  actions?: ReactNode;
  className?: string;
}

export function ChatMessage({
  sender,
  content,
  timestamp,
  actions,
  className,
}: ChatMessageProps) {
  const isUser = sender === "user";

  return (
    <div
      className={cn(
        "flex items-start gap-3",
        isUser && "flex-row-reverse",
        className,
      )}
    >
      <Avatar name={isUser ? "You" : "AI"} size="sm" />
      <div
        className={cn(
          "max-w-[85%] space-y-1.5 rounded-panel px-3.5 py-2.5 text-body",
          isUser
            ? "bg-primary-bg text-primary-fg"
            : "border border-border-hairline bg-surface-elevated text-text-primary",
        )}
      >
        <div>{content}</div>
        {timestamp || actions ? (
          <div className="flex items-center justify-between gap-3 pt-1 text-[10px] opacity-75">
            {timestamp ? <span className="font-mono">{timestamp}</span> : null}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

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

export interface ConfidenceMeterProps {
  score: number;
  label?: string;
  className?: string;
}

export function ConfidenceMeter({
  score,
  label = "Confidence",
  className,
}: ConfidenceMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone =
    clamped >= 80 ? "success" : clamped >= 50 ? "warning" : "destructive";
  const bar =
    clamped >= 80
      ? "bg-success"
      : clamped >= 50
        ? "bg-warning"
        : "bg-destructive";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="text-meta text-text-secondary">{label}</span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-tertiary">
        <div
          className={cn("h-full rounded-full transition-all", bar)}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <Badge tone={tone} className="font-mono tabular-nums">
        {clamped}%
      </Badge>
    </div>
  );
}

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

export interface StreamingTextProps {
  text: string;
  speedMs?: number;
  streaming?: boolean;
  className?: string;
}

export function StreamingText({
  text,
  speedMs = 18,
  streaming = true,
  className,
}: StreamingTextProps) {
  const [count, setCount] = useState(streaming ? 0 : text.length);

  useEffect(() => {
    if (!streaming) {
      setCount(text.length);
      return;
    }
    setCount(0);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          window.clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, speedMs);
    return () => window.clearInterval(id);
  }, [text, speedMs, streaming]);

  const done = count >= text.length;

  return (
    <span className={cn("text-body text-text-primary", className)}>
      {text.slice(0, count)}
      {!done ? (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-accent animate-pulse"
        />
      ) : null}
    </span>
  );
}

export interface ThinkingIndicatorProps {
  durationLabel?: string;
  steps: readonly string[];
  active?: boolean;
  className?: string;
}

export function ThinkingIndicator({
  durationLabel = "Thought for 2.4s",
  steps,
  active = false,
  className,
}: ThinkingIndicatorProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn(
        "rounded-card border border-border-hairline bg-surface-secondary/60 text-meta",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-text-secondary hover:text-text-primary"
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "h-2 w-2 rounded-full bg-accent",
              active && "animate-pulse",
            )}
          />
          <span className="font-medium">{durationLabel}</span>
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? (
        <ul className="space-y-1 border-t border-border-hairline px-3 py-2 text-text-muted">
          {steps.map((s) => (
            <li key={s} className="truncate">
              · {s}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export interface ToolCallCardProps {
  name: string;
  status: "running" | "success" | "error";
  durationMs?: number;
  summary?: string;
  output?: string;
  className?: string;
}

export function ToolCallCard({
  name,
  status,
  durationMs,
  summary,
  output,
  className,
}: ToolCallCardProps) {
  const badgeTone =
    status === "success"
      ? "success"
      : status === "error"
        ? "destructive"
        : "accent";

  return (
    <div className={cn("space-y-2", className)}>
      <Collapsible
        title={name}
        badge={
          <span className="inline-flex items-center gap-1.5">
            {status === "running" ? <Spinner variant="ios" size="xs" /> : null}
            <Badge tone={badgeTone}>{status}</Badge>
            {durationMs !== undefined ? (
              <span className="font-mono text-[10px] text-text-muted">
                {durationMs}ms
              </span>
            ) : null}
          </span>
        }
      >
        {summary ? <p className="mb-2 text-meta">{summary}</p> : null}
        {output ? (
          <pre className="overflow-x-auto rounded-control bg-surface-secondary p-2.5 font-mono text-[11px] text-text-primary">
            <code>{output}</code>
          </pre>
        ) : null}
      </Collapsible>
    </div>
  );
}
