import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../foundation/cn";

export function BentoGrid({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "@container grid grid-cols-1 gap-4 @2xl:grid-cols-3 auto-rows-[minmax(160px,auto)]",
        className,
      )}
      {...props}
    />
  );
}

export interface BentoCardProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  icon?: ReactNode;
  span?: 1 | 2 | 3;
}

export function BentoCard({
  title,
  description,
  icon,
  span = 1,
  className,
  children,
  ...props
}: BentoCardProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-between rounded-2xl bg-surface-elevated border border-black/8 dark:border-white/10 p-5 shadow-xs",
        span === 2 && "@2xl:col-span-2",
        span === 3 && "@2xl:col-span-3",
        className,
      )}
      {...props}
    >
      <div>
        {icon ? <div className="mb-3 text-accent">{icon}</div> : null}
        <h3 className="text-base font-semibold tracking-tight text-text-primary">
          {title}
        </h3>
        {description ? (
          <p className="mt-1 text-sm text-text-muted">{description}</p>
        ) : null}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
