import { Toolbar as BaseToolbar } from "@base-ui/react/toolbar";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface ToolbarProps {
  children: ReactNode;
  variant?: "solid" | "glass";
  sticky?: boolean;
  className?: string;
}

export function Toolbar({
  children,
  variant = "glass",
  sticky = false,
  className,
}: ToolbarProps) {
  return (
    <BaseToolbar.Root
      className={cn(
        "flex max-w-full flex-wrap items-center gap-1.5 rounded-panel px-2.5 py-1.5",
        variant === "glass"
          ? "glass-toolbar"
          : "border border-border-hairline bg-surface-elevated shadow-[var(--strut-shadow-card)]",
        sticky && "sticky top-3 z-30",
        className,
      )}
    >
      {children}
    </BaseToolbar.Root>
  );
}

export function ToolbarGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <BaseToolbar.Group
      className={cn("flex flex-wrap items-center gap-1", className)}
    >
      {children}
    </BaseToolbar.Group>
  );
}

export function ToolbarSeparator({ className }: { className?: string }) {
  return (
    <BaseToolbar.Separator
      className={cn("mx-1 h-5 w-px bg-border-hairline", className)}
    />
  );
}
