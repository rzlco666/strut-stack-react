import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface BrowserFrameProps {
  url: string;
  children: ReactNode;
  className?: string;
}

export function BrowserFrame({ url, children, className }: BrowserFrameProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-panel border border-border-hairline bg-surface-elevated shadow-[var(--strut-shadow-card)]",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b border-border-hairline bg-surface-secondary/70 px-3 py-2">
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
        </div>
        <div className="min-w-0 flex-1 truncate rounded-full border border-border-hairline bg-field px-3 py-0.5 text-center font-mono text-[11px] text-text-muted">
          {url}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

export interface DeviceMockupProps {
  label?: string;
  children: ReactNode;
  className?: string;
}

export function DeviceMockup({
  label = "Mobile preview",
  children,
  className,
}: DeviceMockupProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[320px] overflow-hidden rounded-[24px] border-2 border-border-strong bg-surface-elevated p-3 shadow-[var(--strut-shadow-card)]",
        className,
      )}
    >
      <div className="mx-auto mb-2.5 h-1.5 w-12 rounded-full bg-border-strong" />
      <div className="rounded-card border border-border-hairline bg-surface p-3">
        {children}
      </div>
      {label ? (
        <p className="mt-2 text-center font-mono text-[10px] text-text-muted">
          {label}
        </p>
      ) : null}
    </div>
  );
}

export interface GlassCardProps {
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function GlassCard({
  title,
  subtitle,
  footer,
  children,
  className,
}: GlassCardProps) {
  return (
    <div
      className={cn(
        "glass-panel rounded-panel border border-border-hairline p-4 shadow-[var(--strut-shadow-card)]",
        className,
      )}
    >
      {title || subtitle ? (
        <div className="mb-3 space-y-0.5">
          {title ? (
            <h3 className="text-body font-semibold text-text-primary">
              {title}
            </h3>
          ) : null}
          {subtitle ? (
            <p className="text-meta text-text-muted">{subtitle}</p>
          ) : null}
        </div>
      ) : null}
      <div>{children}</div>
      {footer ? (
        <div className="mt-3 border-t border-border-hairline pt-3">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export interface InsetPanelProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export function InsetPanel({ title, children, className }: InsetPanelProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-border-hairline bg-surface-secondary/60 p-3.5",
        className,
      )}
    >
      {title ? (
        <p className="mb-2 text-meta font-semibold text-text-secondary">
          {title}
        </p>
      ) : null}
      <div>{children}</div>
    </div>
  );
}

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-3",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        {eyebrow ? (
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-section font-semibold tracking-tight text-text-primary">
          {title}
        </h2>
        {description ? (
          <p className="text-meta text-text-secondary">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
