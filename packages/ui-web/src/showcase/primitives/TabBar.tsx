import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface TabBarItem<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
}

export interface TabBarProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  items: readonly TabBarItem<T>[];
  glass?: boolean;
  layoutId?: string;
  className?: string;
}

export function TabBar<T extends string>({
  value,
  onChange,
  items,
  glass = true,
  layoutId = "strut-tabbar-pill",
  className,
}: TabBarProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none]",
        glass
          ? "glass-pill"
          : "border border-border-hairline bg-surface-secondary",
        className,
      )}
    >
      {items.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-meta font-medium transition-colors",
              active
                ? "text-text-primary"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {active ? (
              <m.span
                layoutId={layoutId}
                transition={springs.snappy}
                className="absolute inset-0 rounded-full bg-surface-elevated shadow-[var(--strut-shadow-button)]"
              />
            ) : null}
            {item.icon ? (
              <span className="relative z-10">{item.icon}</span>
            ) : null}
            <span className="relative z-10">{item.label}</span>
            {item.badge !== undefined ? (
              <span className="relative z-10 rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] text-accent">
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
