import { Toast as BaseToast } from "@base-ui/react/toast";
import { Xmark } from "@gravity-ui/icons";
import type { ReactNode } from "react";

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <BaseToast.Provider>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 outline-none">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager();
  return (
    <>
      {toasts.map((toast) => (
        <BaseToast.Root
          key={toast.id}
          toast={toast}
          className="glass-overlay flex items-start justify-between gap-3 rounded-2xl p-3.5"
        >
          <BaseToast.Content className="space-y-0.5">
            {toast.title ? (
              <BaseToast.Title className="text-[13px] font-medium text-text-primary" />
            ) : null}
            {toast.description ? (
              <BaseToast.Description className="text-xs text-text-muted" />
            ) : null}
          </BaseToast.Content>
          <BaseToast.Close
            aria-label="Close"
            className="rounded-md p-1 text-text-muted hover:text-text-primary"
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
  return {
    toast: (opts: { title: string; description?: string; tone?: ToastTone }) =>
      manager.add({
        title: opts.title,
        description: opts.description,
        type: opts.tone,
      }),
  };
}
