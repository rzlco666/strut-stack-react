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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-text-primary sm:text-2xl">
              {title}
            </h1>
            {badge}
          </div>
          {description ? (
            <p className="mt-1 text-[13px] text-text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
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
        <p className="text-[13px] font-medium text-text-primary">{title}</p>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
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
        "divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface-elevated",
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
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
