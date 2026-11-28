import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { isValidElement, type ReactNode } from "react";

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
}

export function Tooltip({ content, children }: TooltipProps) {
  return (
    <BaseTooltip.Root>
      {isValidElement(children) ? (
        <BaseTooltip.Trigger render={children} />
      ) : (
        <BaseTooltip.Trigger
          render={<span className="inline-flex">{children}</span>}
        />
      )}
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner sideOffset={6} className="z-50">
          <BaseTooltip.Popup className="rounded-control border border-border-strong bg-primary-bg px-2.5 py-1 text-meta font-medium text-primary-fg shadow-md">
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
