import { ArrowDownToLine, Check, Comment } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";
import { Badge } from "../../primitives/Badge";
import { Button } from "../../primitives/Button";
import { QuotaMeter } from "../telemetry/telemetry";

export interface PricingTierCardProps {
  name: string;
  price: string;
  period?: string;
  description?: string;
  features: readonly string[];
  highlighted?: boolean;
  ctaLabel?: string;
  onSelect?: () => void;
  className?: string;
}

export function PricingTierCard({
  name,
  price,
  period = "/mo",
  description,
  features,
  highlighted = false,
  ctaLabel = "Select plan",
  onSelect,
  className,
}: PricingTierCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 rounded-panel border bg-surface-elevated p-4 shadow-[var(--strut-shadow-card)]",
        highlighted
          ? "border-accent ring-1 ring-accent/30"
          : "border-border-hairline",
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-body font-semibold text-text-primary">{name}</h3>
          {highlighted ? <Badge tone="accent">Popular</Badge> : null}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="font-mono text-page font-semibold tabular-nums text-text-primary">
            {price}
          </span>
          <span className="text-meta text-text-muted">{period}</span>
        </div>
        {description ? (
          <p className="text-meta text-text-secondary">{description}</p>
        ) : null}
        <ul className="space-y-1.5 text-meta text-text-secondary">
          {features.map((feat) => (
            <li key={feat} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-success" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </div>
      <Button
        variant={highlighted ? "accent" : "secondary"}
        size="sm"
        onClick={onSelect}
        className="w-full"
      >
        {ctaLabel}
      </Button>
    </div>
  );
}

export interface UsageSummaryCardProps {
  plan: string;
  seatsUsed: number;
  seatsLimit: number;
  storageUsedGb: number;
  storageLimitGb: number;
  onUpgrade?: () => void;
  className?: string;
}

export function UsageSummaryCard({
  plan,
  seatsUsed,
  seatsLimit,
  storageUsedGb,
  storageLimitGb,
  onUpgrade,
  className,
}: UsageSummaryCardProps) {
  return (
    <div
      className={cn(
        "space-y-3 rounded-card border border-border-hairline bg-surface-elevated p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-body font-semibold text-text-primary">
          {plan} plan
        </span>
        {onUpgrade ? (
          <Button size="sm" variant="rim" onClick={onUpgrade}>
            Upgrade
          </Button>
        ) : null}
      </div>
      <QuotaMeter label="Seats" used={seatsUsed} limit={seatsLimit} />
      <QuotaMeter
        label="Storage"
        used={storageUsedGb}
        limit={storageLimitGb}
        unit=" GB"
      />
    </div>
  );
}

export interface InvoiceRowProps {
  id: string;
  date: string;
  amount: string;
  status: "paid" | "due" | "overdue";
  onDownload?: () => void;
  className?: string;
}

const INVOICE_TONES: Record<
  InvoiceRowProps["status"],
  "success" | "warning" | "destructive"
> = {
  paid: "success",
  due: "warning",
  overdue: "destructive",
};

export function InvoiceRow({
  id,
  date,
  amount,
  status,
  onDownload,
  className,
}: InvoiceRowProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-hairline bg-surface-elevated px-3.5 py-2.5 text-meta",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="font-mono font-semibold text-text-primary">{id}</span>
        <span className="text-text-muted">{date}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <span className="font-mono font-medium tabular-nums text-text-primary">
          {amount}
        </span>
        <Badge tone={INVOICE_TONES[status]}>{status}</Badge>
        {onDownload ? (
          <button
            type="button"
            onClick={onDownload}
            aria-label={`Download ${id}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-control text-text-muted hover:bg-surface-secondary hover:text-text-primary"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export interface WorkspaceBadgeProps {
  name: string;
  plan?: string;
  className?: string;
}

export function WorkspaceBadge({ name, plan, className }: WorkspaceBadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface-elevated px-2.5 py-1 text-meta",
        className,
      )}
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft font-mono text-[10px] font-semibold text-accent">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className="font-medium text-text-primary">{name}</span>
      {plan ? <Badge tone="neutral">{plan}</Badge> : null}
    </div>
  );
}

export interface MemberRowProps {
  name: string;
  email: string;
  memberRole: string;
  action?: ReactNode;
  className?: string;
}

export function MemberRow({
  name,
  email,
  memberRole,
  action,
  className,
}: MemberRowProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-hairline bg-surface-elevated px-3.5 py-2.5",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-body font-medium text-text-primary">
          {name}
        </p>
        <p className="truncate text-meta text-text-muted">{email}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge tone="neutral">{memberRole}</Badge>
        {action}
      </div>
    </div>
  );
}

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
