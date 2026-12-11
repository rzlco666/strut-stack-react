import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export interface ScrollAreaProps {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
  orientation?: "vertical" | "horizontal" | "both";
  edgeBlur?: boolean;
}

export function ScrollArea({
  children,
  className,
  viewportClassName,
  orientation = "vertical",
  edgeBlur = false,
}: ScrollAreaProps) {
  return (
    <BaseScrollArea.Root className={cn("relative overflow-hidden", className)}>
      <BaseScrollArea.Viewport
        className={cn(
          "h-full w-full overscroll-contain",
          orientation === "horizontal"
            ? "overflow-x-auto overflow-y-hidden"
            : orientation === "both"
              ? "overflow-auto"
              : "overflow-y-auto overflow-x-hidden",
          edgeBlur && orientation === "vertical" && "strut-scroll-mask",
          viewportClassName,
        )}
      >
        {children}
      </BaseScrollArea.Viewport>
      {orientation !== "horizontal" ? (
        <BaseScrollArea.Scrollbar
          orientation="vertical"
          className="flex w-2 touch-none select-none p-0.5 transition-opacity duration-150"
        >
          <BaseScrollArea.Thumb className="w-full rounded-full bg-border-strong/80 hover:bg-text-muted" />
        </BaseScrollArea.Scrollbar>
      ) : null}
      {orientation !== "vertical" ? (
        <BaseScrollArea.Scrollbar
          orientation="horizontal"
          className="flex h-2 touch-none select-none p-0.5 transition-opacity duration-150"
        >
          <BaseScrollArea.Thumb className="h-full rounded-full bg-border-strong/80 hover:bg-text-muted" />
        </BaseScrollArea.Scrollbar>
      ) : null}
    </BaseScrollArea.Root>
  );
}
