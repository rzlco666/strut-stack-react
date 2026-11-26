import { Toast as BaseToast } from "@base-ui/react/toast";
import { X } from "lucide-react";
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
          className="strut-glass flex items-start justify-between gap-3 rounded-2xl border border-black/8 dark:border-white/10 p-4 shadow-xl"
        >
          <BaseToast.Content className="space-y-0.5">
            {toast.title ? (
              <BaseToast.Title className="text-sm font-medium text-text-primary" />
            ) : null}
            {toast.description ? (
              <BaseToast.Description className="text-xs text-text-muted" />
            ) : null}
          </BaseToast.Content>
          <BaseToast.Close
            aria-label="Close"
            className="rounded-md p-1 text-text-muted hover:text-text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </BaseToast.Close>
        </BaseToast.Root>
      ))}
    </>
  );
}

export function useToast() {
  const manager = BaseToast.useToastManager();
  return {
    toast: (opts: { title: string; description?: string }) =>
      manager.add({ title: opts.title, description: opts.description }),
  };
}
