import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface AspectBoxProps {
  ratio?: "16/9" | "4/3" | "1/1" | "21/9";
  children: ReactNode;
  className?: string;
}

const ASPECT_CLASSES: Record<NonNullable<AspectBoxProps["ratio"]>, string> = {
  "16/9": "aspect-video",
  "4/3": "aspect-[4/3]",
  "1/1": "aspect-square",
  "21/9": "aspect-[21/9]",
};

export function AspectBox({
  ratio = "16/9",
  children,
  className,
}: AspectBoxProps) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-card border border-border-hairline bg-surface-secondary",
        ASPECT_CLASSES[ratio],
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface DividerWithActionProps {
  label: string;
  onAction?: () => void;
  className?: string;
}

export function DividerWithAction({
  label,
  onAction,
  className,
}: DividerWithActionProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="h-px flex-1 bg-border-hairline" />
      {onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="rounded-full border border-border-hairline bg-surface-elevated px-3 py-1 text-[11px] font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          {label}
        </button>
      ) : (
        <span className="text-[11px] font-medium text-text-muted">{label}</span>
      )}
      <span className="h-px flex-1 bg-border-hairline" />
    </div>
  );
}

export interface FloatingDockItem {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
}

export interface FloatingDockProps {
  items: readonly FloatingDockItem[];
  className?: string;
}

export function FloatingDock({ items, className }: FloatingDockProps) {
  return (
    <nav
      aria-label="Floating dock"
      className={cn(
        "glass-pill inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5 shadow-[var(--strut-shadow-card)] [scrollbar-width:none]",
        className,
      )}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onClick}
          aria-label={item.label}
          title={item.label}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-meta font-medium transition-colors",
            item.active
              ? "bg-primary-bg text-primary-fg shadow-[var(--strut-shadow-button)]"
              : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
          )}
        >
          {item.icon}
          <span className="hidden @sm:inline">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

export interface RibbonBannerProps {
  label: string;
  tone?: "accent" | "success" | "warning";
  className?: string;
}

const RIBBON_TONES: Record<NonNullable<RibbonBannerProps["tone"]>, string> = {
  accent: "border-accent/25 bg-accent-soft text-accent",
  success: "border-success/25 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
};

export function RibbonBanner({
  label,
  tone = "accent",
  className,
}: RibbonBannerProps) {
  return (
    <div
      className={cn(
        "w-full rounded-control border px-3 py-1.5 text-center text-meta font-medium",
        RIBBON_TONES[tone],
        className,
      )}
    >
      {label}
    </div>
  );
}
