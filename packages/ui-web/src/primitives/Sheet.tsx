import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { springs } from "@strut/tokens";
import { X } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: SheetProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col strut-glass border-l border-black/8 dark:border-white/10 p-6 shadow-2xl",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border-hairline pb-4">
            <div>
              {title ? (
                <BaseDialog.Title className="text-base font-semibold text-text-primary">
                  {title}
                </BaseDialog.Title>
              ) : null}
              {description ? (
                <BaseDialog.Description className="mt-0.5 text-xs text-text-muted">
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
          <div className="mt-4 flex-1 overflow-y-auto">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
