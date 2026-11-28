import { Tray } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card bg-surface-secondary/60 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-5 w-5 items-center justify-center text-text-muted">
        {icon ?? <Tray className="h-[18px] w-[18px]" />}
      </div>
      <p className="text-body font-medium text-text-primary">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-body text-text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
