import { PreviewCard as BasePreviewCard } from "@base-ui/react/preview-card";
import { isValidElement, type ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface HoverCardProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
}

export function HoverCard({
  trigger,
  children,
  align = "start",
  className,
}: HoverCardProps) {
  return (
    <BasePreviewCard.Root>
      {isValidElement(trigger) ? (
        <BasePreviewCard.Trigger render={trigger} />
      ) : (
        <BasePreviewCard.Trigger
          render={<span className="inline-flex">{trigger}</span>}
        />
      )}
      <BasePreviewCard.Portal>
        <BasePreviewCard.Positioner
          align={align}
          sideOffset={6}
          className="z-50"
        >
          <BasePreviewCard.Popup
            className={cn(
              "w-72 strut-overlay rounded-card p-3.5 text-body text-text-primary",
              className,
            )}
          >
            {children}
          </BasePreviewCard.Popup>
        </BasePreviewCard.Positioner>
      </BasePreviewCard.Portal>
    </BasePreviewCard.Root>
  );
}
