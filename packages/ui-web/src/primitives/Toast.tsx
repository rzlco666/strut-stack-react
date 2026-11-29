import { Toast as BaseToast } from "@base-ui/react/toast";
import {
  CircleCheck,
  CircleInfo,
  CircleXmark,
  TriangleExclamation,
  Xmark,
} from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { useCallback, useMemo } from "react";

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <BaseToast.Provider>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

function ToastIcon({ tone }: { tone?: string }) {
  if (tone === "success") {
    return <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />;
  }
  if (tone === "warning") {
    return (
      <TriangleExclamation className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
    );
  }
  if (tone === "destructive") {
    return <CircleXmark className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />;
  }
  return <CircleInfo className="mt-0.5 h-4 w-4 shrink-0 text-accent" />;
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager();
  return (
    <>
      {toasts.map((toast) => (
        <BaseToast.Root
          key={toast.id}
          toast={toast}
          className="strut-overlay flex items-start justify-between gap-3 rounded-card p-3.5"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <ToastIcon tone={toast.type ?? "info"} />
            <BaseToast.Content className="min-w-0 space-y-0.5">
              {toast.title ? (
                <BaseToast.Title className="text-body font-medium text-text-primary" />
              ) : null}
              {toast.description ? (
                <BaseToast.Description className="text-meta text-text-secondary" />
              ) : null}
            </BaseToast.Content>
          </div>
          <BaseToast.Close
            aria-label="Close"
            className="rounded-control p-1 text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
          >
            <Xmark className="h-3.5 w-3.5" />
          </BaseToast.Close>
        </BaseToast.Root>
      ))}
    </>
  );
}

export type ToastTone = "default" | "success" | "warning" | "destructive";

export function useToast() {
  const manager = BaseToast.useToastManager();
  const toast = useCallback(
    (opts: { title: string; description?: string; tone?: ToastTone }) =>
      manager.add({
        title: opts.title,
        description: opts.description,
        type: opts.tone,
      }),
    [manager],
  );
  return useMemo(() => ({ toast }), [toast]);
}
