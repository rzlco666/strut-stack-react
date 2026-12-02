import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Xmark } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

const SHEET_SIZES = {
  sm: "max-w-sm",
  md: "max-w-[440px]",
  lg: "max-w-lg",
  xl: "max-w-2xl",
} as const;

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string | undefined;
  description?: string | undefined;
  size?: keyof typeof SHEET_SIZES;
  backdrop?: "dim" | "subtle" | "none";
  glass?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  backdrop = "dim",
  glass = false,
  footer,
  children,
  className,
}: SheetProps) {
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
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              transition={springs.fluid}
            />
          }
          className={cn(
            "fixed inset-y-3 right-3 z-50 flex w-[calc(100vw-1.5rem)] flex-col overflow-hidden",
            glass ? "glass-overlay rounded-panel" : "strut-overlay",
            SHEET_SIZES[size],
            className,
          )}
        >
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
              className="rounded-control p-1.5 text-text-muted transition-colors duration-150 hover:bg-surface-secondary hover:text-text-primary"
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
