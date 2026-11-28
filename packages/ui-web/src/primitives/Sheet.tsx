import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

const SHEET_SIZES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-2xl",
} as const;

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  size?: keyof typeof SHEET_SIZES;
  children: ReactNode;
  className?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  children,
  className,
}: SheetProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <BaseDialog.Popup
          render={
            <m.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex w-full flex-col glass-overlay border-y-0 border-r-0 p-6",
            SHEET_SIZES[size],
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
              className="rounded-lg p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary transition-colors"
            >
              <Xmark className="h-4 w-4" />
            </BaseDialog.Close>
          </div>
          <div className="mt-4 flex-1 overflow-y-auto">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
