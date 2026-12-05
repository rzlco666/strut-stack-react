import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { CircleInfo, TriangleExclamation } from "@gravity-ui/icons";
import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "../foundation/cn";
import { Button } from "./Button";
import { Input } from "./Input";

export interface AlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  tone?: "destructive" | "warning" | "info";
  confirmLabel?: string;
  cancelLabel?: string;
  confirmPhrase?: string;
  pending?: boolean;
  onConfirm: () => void;
}

export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  tone = "destructive",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmPhrase,
  pending,
  onConfirm,
}: AlertDialogProps) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  const phraseOk = !confirmPhrase || typed.trim() === confirmPhrase;

  return (
    <BaseAlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className="fixed inset-0 z-[65] bg-black/45 backdrop-blur-[2px]" />
        <BaseAlertDialog.Popup
          render={
            <m.div
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={springs.fluid}
            />
          }
          className="fixed left-1/2 top-1/2 z-[70] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden strut-overlay"
        >
          <div className="flex items-start gap-3.5 px-6 pt-5 pb-4">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-control",
                tone === "destructive"
                  ? "bg-destructive-soft text-destructive"
                  : tone === "warning"
                    ? "bg-warning-soft text-warning"
                    : "bg-accent-soft text-accent",
              )}
            >
              {tone === "info" ? (
                <CircleInfo className="h-4 w-4" />
              ) : (
                <TriangleExclamation className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 space-y-1">
              <BaseAlertDialog.Title className="text-title font-semibold text-text-primary">
                {title}
              </BaseAlertDialog.Title>
              {description ? (
                <BaseAlertDialog.Description className="text-body text-text-secondary">
                  {description}
                </BaseAlertDialog.Description>
              ) : null}
            </div>
          </div>

          {confirmPhrase ? (
            <div className="px-6 pb-4">
              <p className="mb-1.5 text-meta text-text-muted">
                Type{" "}
                <span className="font-mono font-semibold text-text-primary">
                  {confirmPhrase}
                </span>{" "}
                to confirm
              </p>
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={confirmPhrase}
              />
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-border-hairline bg-surface-secondary/40 px-6 py-3.5">
            <BaseAlertDialog.Close
              render={<Button variant="secondary">{cancelLabel}</Button>}
            />
            <Button
              variant={tone === "destructive" ? "destructive" : "primary"}
              disabled={pending || !phraseOk}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}
