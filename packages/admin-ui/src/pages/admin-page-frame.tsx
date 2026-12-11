import { Badge, cn } from "@strut/ui-web";
import { PageHeader } from "@strut/ui-web/showcase";
import type { ReactNode } from "react";

export interface AdminPageFrameProps {
  title: string;
  description: string;
  badgeLabel?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function AdminPageFrame({
  title,
  description,
  badgeLabel,
  actions,
  children,
  className,
}: AdminPageFrameProps) {
  return (
    <section className={cn("space-y-6", className)}>
      <PageHeader
        title={title}
        description={description}
        {...(badgeLabel !== undefined
          ? { badge: <Badge tone="neutral">{badgeLabel}</Badge> }
          : {})}
        {...(actions !== undefined ? { actions } : {})}
      />
      <div className="rounded-card border border-border-hairline bg-surface-elevated p-5 shadow-[var(--strut-shadow-card)]">
        {children ?? (
          <p className="text-body text-text-secondary">
            Mount a custom page override in your admin registry to customize
            this view.
          </p>
        )}
      </div>
    </section>
  );
}
