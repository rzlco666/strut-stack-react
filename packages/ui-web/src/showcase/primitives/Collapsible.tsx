import { Collapsible as BaseCollapsible } from "@base-ui/react/collapsible";
import { ChevronDown } from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface CollapsibleProps {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}

export function Collapsible({
  title,
  badge,
  defaultOpen = false,
  open,
  onOpenChange,
  children,
  className,
}: CollapsibleProps) {
  return (
    <BaseCollapsible.Root
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      className={cn(
        "overflow-hidden rounded-card border border-border-hairline bg-surface-elevated",
        className,
      )}
    >
      <BaseCollapsible.Trigger className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-body font-medium text-text-primary transition-colors hover:bg-surface-secondary/60">
        <span className="flex items-center gap-2">
          <span>{title}</span>
          {badge}
        </span>
        <ChevronDown className="h-4 w-4 text-text-muted transition-transform duration-200 group-data-[panel-open]:rotate-180" />
      </BaseCollapsible.Trigger>
      <BaseCollapsible.Panel className="border-t border-border-hairline px-4 py-3 text-body text-text-secondary">
        {children}
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  );
}
