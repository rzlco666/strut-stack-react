import { Check, Comment } from "@gravity-ui/icons";
import { cn } from "../foundation/cn";

export interface PresenceUser {
  id: string;
  name: string;
  online?: boolean;
}

export interface PresenceStackProps {
  users: readonly PresenceUser[];
  max?: number;
  className?: string;
}

export function PresenceStack({
  users,
  max = 4,
  className,
}: PresenceStackProps) {
  const visible = users.slice(0, max);
  const overflow = Math.max(0, users.length - max);

  return (
    <div className={cn("inline-flex items-center -space-x-2", className)}>
      {visible.map((u) => (
        <span
          key={u.id}
          title={u.name}
          className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface-elevated bg-accent-soft font-mono text-[11px] font-semibold text-accent"
        >
          {u.name.slice(0, 1).toUpperCase()}
          {u.online ? (
            <span className="absolute right-0 bottom-0 h-2 w-2 rounded-full border border-surface-elevated bg-success" />
          ) : null}
        </span>
      ))}
      {overflow > 0 ? (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface-elevated bg-surface-secondary font-mono text-[10px] font-medium text-text-secondary">
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}

export interface CommentThreadProps {
  author: string;
  timestamp: string;
  body: string;
  replyCount?: number;
  className?: string;
}

export function CommentThread({
  author,
  timestamp,
  body,
  replyCount,
  className,
}: CommentThreadProps) {
  return (
    <div
      className={cn(
        "space-y-2 rounded-card border border-border-hairline bg-surface-elevated p-3.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-meta">
        <span className="font-semibold text-text-primary">{author}</span>
        <span className="font-mono text-[11px] text-text-muted">
          {timestamp}
        </span>
      </div>
      <p className="text-body leading-relaxed text-text-secondary">{body}</p>
      {replyCount !== undefined ? (
        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent">
          <Comment className="h-3 w-3" />
          <span>{replyCount} replies</span>
        </div>
      ) : null}
    </div>
  );
}

export interface ReactionItem {
  id: string;
  label: string;
  count: number;
  reacted?: boolean;
}

export interface ReactionBarProps {
  reactions: readonly ReactionItem[];
  onToggle: (id: string) => void;
  className?: string;
}

export function ReactionBar({
  reactions,
  onToggle,
  className,
}: ReactionBarProps) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {reactions.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={item.reacted}
          onClick={() => onToggle(item.id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-meta transition-colors",
            item.reacted
              ? "border-accent/30 bg-accent-soft text-accent"
              : "border-border-hairline bg-surface-secondary text-text-secondary hover:text-text-primary",
          )}
        >
          <span>{item.label}</span>
          <span className="font-mono text-[11px] tabular-nums">
            {item.count}
          </span>
        </button>
      ))}
    </div>
  );
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ChecklistCardProps {
  title: string;
  items: readonly ChecklistItem[];
  onToggle: (id: string) => void;
  className?: string;
}

export function ChecklistCard({
  title,
  items,
  onToggle,
  className,
}: ChecklistCardProps) {
  const doneCount = items.filter((i) => i.done).length;

  return (
    <div
      className={cn(
        "space-y-2.5 rounded-card border border-border-hairline bg-surface-elevated p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-body font-semibold text-text-primary">{title}</h3>
        <span className="font-mono text-[11px] tabular-nums text-text-muted">
          {doneCount}/{items.length}
        </span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            className="flex w-full items-center gap-2.5 rounded-control px-2 py-1 text-left text-meta transition-colors hover:bg-surface-secondary"
          >
            <span
              className={cn(
                "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                item.done
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border-strong bg-field",
              )}
            >
              {item.done ? <Check className="h-3 w-3" /> : null}
            </span>
            <span
              className={cn(
                item.done
                  ? "line-through text-text-muted"
                  : "text-text-primary",
              )}
            >
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
