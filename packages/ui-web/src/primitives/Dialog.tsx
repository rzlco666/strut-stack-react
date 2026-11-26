import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { springs } from "@strut/tokens";
import { X } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: DialogProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 strut-glass rounded-2xl border border-black/8 dark:border-white/10 p-6 shadow-2xl",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              {title ? (
                <BaseDialog.Title className="text-base font-semibold text-text-primary">
                  {title}
                </BaseDialog.Title>
              ) : null}
              {description ? (
                <BaseDialog.Description className="mt-1 text-sm text-text-muted">
                  {description}
                </BaseDialog.Description>
              ) : null}
            </div>
            <BaseDialog.Close
              aria-label="Close"
              className="rounded-lg p-1 text-text-muted hover:bg-black/5 dark:hover:bg-white/10 hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </BaseDialog.Close>
          </div>
          <div className="mt-4">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
