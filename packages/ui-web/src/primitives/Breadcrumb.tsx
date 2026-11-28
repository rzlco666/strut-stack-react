import { ChevronRight } from "@gravity-ui/icons";
import { Fragment } from "react";
import { cn } from "../foundation/cn";

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  current?: boolean;
}

export interface BreadcrumbProps {
  items: readonly BreadcrumbItem[];
  className?: string;
}

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("flex items-center gap-1.5 text-body", className)}
    >
      {items.map((item, idx) => (
        <Fragment key={item.label}>
          {idx > 0 ? (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />
          ) : null}
          {item.onClick && !item.current ? (
            <button
              type="button"
              onClick={item.onClick}
              className="truncate text-text-muted transition-colors hover:text-text-primary"
            >
              {item.label}
            </button>
          ) : (
            <span
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "truncate",
                item.current
                  ? "font-medium text-text-primary"
                  : "text-text-muted",
              )}
            >
              {item.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
