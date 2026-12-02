import { Badge, cn } from "@strut/ui-web";
import type { ReactNode } from "react";

export function ShowcaseCard({
  title,
  description,
  replaces,
  children,
  className,
}: {
  title: string;
  description?: string;
  replaces?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden tactile-card", className)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-body font-semibold text-text-primary">{title}</h3>
          {description ? (
            <p className="mt-0.5 text-meta text-text-muted">{description}</p>
          ) : null}
        </div>
        {replaces ? (
          <Badge tone="neutral" className="shrink-0 font-mono text-[10px]">
            {replaces}
          </Badge>
        ) : null}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}
