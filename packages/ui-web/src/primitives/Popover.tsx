import { Popover as BasePopover } from "@base-ui/react/popover";
import { isValidElement, type ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface PopoverProps {
  trigger: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "center" | "end";
  className?: string;
}

export function Popover({
  trigger,
  children,
  open,
  onOpenChange,
  align = "start",
  className,
}: PopoverProps) {
  return (
    <BasePopover.Root open={open} onOpenChange={onOpenChange}>
      {isValidElement(trigger) ? (
        <BasePopover.Trigger render={trigger} />
      ) : (
        <BasePopover.Trigger
          nativeButton={false}
          render={<span className="inline-flex">{trigger}</span>}
        />
      )}
      <BasePopover.Portal>
        <BasePopover.Positioner align={align} sideOffset={6} className="z-[80]">
          <BasePopover.Popup
            className={cn(
              "strut-overlay rounded-card p-3 text-text-primary",
              className,
            )}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
