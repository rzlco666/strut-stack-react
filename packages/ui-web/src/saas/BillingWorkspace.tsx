import { ArrowDownToLine, Check } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";
import { Badge } from "../primitives/Badge";
import { Button } from "../primitives/Button";
import { QuotaMeter } from "../telemetry/StatusMetrics";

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
