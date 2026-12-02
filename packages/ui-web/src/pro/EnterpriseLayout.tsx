import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  tabs,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-page font-semibold tracking-[-0.02em] text-text-primary">
              {title}
            </h1>
            {badge}
          </div>
          {description ? (
            <p className="mt-1.5 text-body text-text-secondary">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 max-md:w-full max-md:[&>*]:flex-1">
            {actions}
          </div>
        ) : null}
      </div>
      {tabs ? <div>{tabs}</div> : null}
    </div>
  );
}

export function SettingRow({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 py-4 md:grid-cols-[260px_1fr] md:items-start md:gap-6",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-body font-medium text-text-primary">{title}</p>
        {description ? (
          <p className="mt-0.5 text-meta leading-relaxed text-text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function KeyValueList({
  items,
  className,
}: {
  items: { label: string; value: ReactNode; mono?: boolean }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "divide-y divide-border-hairline rounded-card bg-surface-elevated shadow-[var(--strut-shadow-card)]",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-4 px-4 py-2.5 text-body"
        >
          <dt className="text-text-muted">{item.label}</dt>
          <dd
            className={cn(
              "text-right font-medium text-text-primary",
              item.mono && "font-mono",
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface MetricStripItem {
  label: string;
  value: string | number;
  detail?: string;
  icon?: ReactNode;
}

export function MetricStrip({
  items,
  className,
}: {
  items: readonly MetricStripItem[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(175px,1fr))] gap-px overflow-hidden tactile-card bg-border-hairline",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="min-w-0 bg-surface-elevated px-5 py-3.5"
        >
          <div className="flex items-center gap-1.5 text-meta font-medium text-text-muted">
            {item.icon ? (
              <span className="shrink-0 opacity-80">{item.icon}</span>
            ) : null}
            <span className="truncate">{item.label}</span>
          </div>
          <p className="mt-1 truncate text-[20px] leading-7 font-semibold tracking-tight tabular-nums text-text-primary">
            {item.value}
          </p>
          {item.detail ? (
            <p className="mt-0.5 truncate text-meta text-text-secondary">
              {item.detail}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
