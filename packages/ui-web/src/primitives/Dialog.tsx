import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

const DIALOG_SIZES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
} as const;

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string | undefined;
  description?: string | undefined;
  size?: keyof typeof DIALOG_SIZES;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  footer,
  children,
  className,
}: DialogProps) {
  const hasHeader = Boolean(title || description);
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden strut-overlay",
            DIALOG_SIZES[size],
            className,
          )}
        >
          {hasHeader ? (
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-hairline px-6 py-4">
              <div className="min-w-0">
                {title ? (
                  <BaseDialog.Title className="text-title font-semibold text-text-primary">
                    {title}
                  </BaseDialog.Title>
                ) : null}
                {description ? (
                  <BaseDialog.Description className="mt-1 text-body text-text-secondary">
                    {description}
                  </BaseDialog.Description>
                ) : null}
              </div>
              <BaseDialog.Close
                aria-label="Close"
                className="rounded-control p-1.5 text-text-muted transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary"
              >
                <Xmark className="h-4 w-4" />
              </BaseDialog.Close>
            </div>
          ) : null}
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
