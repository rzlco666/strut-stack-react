import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../../foundation/cn";

const MODAL_SIZES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-xl",
  xl: "max-w-3xl",
  fullscreen: "max-w-[calc(100vw-2rem)] h-[calc(100vh-2rem)]",
} as const;

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string | undefined;
  description?: string | undefined;
  icon?: ReactNode;
  size?: keyof typeof MODAL_SIZES;
  glass?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  icon,
  size = "md",
  glass = false,
  footer,
  children,
  className,
}: ModalProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={springs.snappy}
            />
          }
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex w-[calc(100vw-2rem)] max-h-[85vh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden",
            glass ? "glass-overlay rounded-panel" : "strut-overlay",
            MODAL_SIZES[size],
            className,
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-hairline px-6 py-4">
            <div className="flex min-w-0 items-start gap-3">
              {icon ? <div className="mt-0.5 shrink-0">{icon}</div> : null}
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
