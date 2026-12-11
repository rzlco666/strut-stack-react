import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

export type DrawerSide = "bottom" | "left" | "right" | "top";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: DrawerSide;
  title?: string | undefined;
  description?: string | undefined;
  glass?: boolean;
  backdrop?: "dim" | "subtle" | "none";
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

const POSITION_CLASS: Record<DrawerSide, string> = {
  bottom:
    "inset-x-3 bottom-3 max-h-[82vh] rounded-panel pb-[env(safe-area-inset-bottom,0px)]",
  top: "inset-x-3 top-3 max-h-[82vh] rounded-panel",
  left: "inset-y-3 left-3 w-[calc(100vw-1.5rem)] max-w-md rounded-panel",
  right: "inset-y-3 right-3 w-[calc(100vw-1.5rem)] max-w-md rounded-panel",
};

const INITIAL_OFFSET: Record<DrawerSide, { x?: string; y?: string }> = {
  bottom: { y: "100%" },
  top: { y: "-100%" },
  left: { x: "-100%" },
  right: { x: "100%" },
};

export function Drawer({
  open,
  onOpenChange,
  side = "bottom",
  title,
  description,
  glass = false,
  backdrop = "dim",
  footer,
  children,
  className,
}: DrawerProps) {
  const backdropClass =
    backdrop === "none"
      ? "fixed inset-0 z-50 bg-transparent"
      : backdrop === "subtle"
        ? "fixed inset-0 z-50 bg-black/15"
        : "fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]";

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={backdropClass} />
        <BaseDialog.Popup
          render={
            <m.div
              initial={INITIAL_OFFSET[side]}
              animate={{ x: 0, y: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden",
            glass ? "glass-overlay" : "strut-overlay",
            POSITION_CLASS[side],
            className,
          )}
        >
          {side === "bottom" ? (
            <div className="flex justify-center pt-2.5">
              <span className="h-1 w-10 rounded-full bg-border-strong" />
            </div>
          ) : null}
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-hairline px-6 py-4">
            <div className="min-w-0">
              {title ? (
                <BaseDialog.Title className="text-title font-semibold text-text-primary">
                  {title}
                </BaseDialog.Title>
              ) : null}
              {description ? (
                <BaseDialog.Description className="mt-0.5 text-meta text-text-muted">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>
            <BaseDialog.Close
              aria-label="Close"
              className="rounded-control p-1.5 text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
            >
              <Xmark className="h-4 w-4" />
            </BaseDialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5 strut-scrollbar">
            {children}
          </div>
          {footer ? (
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border-hairline bg-surface-secondary/40 px-6 py-3.5">
              {footer}
            </div>
          ) : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
