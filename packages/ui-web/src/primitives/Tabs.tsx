import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { type ReactNode, useId } from "react";
import { cn } from "../foundation/cn";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: ReactNode;
}

export interface TabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  items: readonly TabItem<T>[];
  variant?: "pill" | "underline";
  className?: string;
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  variant = "pill",
  className,
}: TabsProps<T>) {
  const layoutId = useId();
  const isUnderline = variant === "underline";

  return (
    <div
      role="tablist"
      className={cn(
        isUnderline
          ? "flex flex-wrap items-center gap-1 border-b border-border-hairline"
          : "inline-flex max-w-full flex-wrap items-center rounded-[10px] border border-border-hairline bg-surface-secondary/90 p-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 text-body font-medium transition-colors duration-150 ease-out-strong",
              isUnderline ? "px-3 py-2" : "rounded-control px-3 py-1",
              active
                ? "text-text-primary"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {active ? (
              <m.div
                layoutId={layoutId}
                transition={springs.snappy}
                className={cn(
                  "absolute",
                  isUnderline
                    ? "inset-x-1 bottom-0 h-0.5 rounded-full bg-accent"
                    : "inset-0 rounded-control bg-surface-elevated shadow-[var(--strut-shadow-button)]",
                )}
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.count !== undefined ? (
                <span className="rounded-full bg-surface-elevated/80 px-1.5 py-0.5 text-[10px] leading-none text-text-muted tabular-nums">
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
