import { useToast } from "@strut/ui-web";
import { useAdminPageShell } from "../../runtime";

export interface ActionToastHelpers {
  toastSuccess: (title: string, description?: string) => void;
  toastError: (err: unknown, fallbackTitle?: string) => void;
  runAction: <T>(
    fn: () => Promise<T>,
    successTitle: string,
    fallbackErrorTitle?: string,
  ) => Promise<T | undefined>;
}

export function useActionToast(): ActionToastHelpers {
  const { toast } = useToast();
  const { t, resolveErrorMessage } = useAdminPageShell();

  const toastSuccess = (title: string, description?: string) =>
    toast({ title, ...(description ? { description } : {}), tone: "success" });

  const toastError = (err: unknown, fallbackTitle?: string) =>
    toast({
      title: fallbackTitle ?? t("common.errorTitle"),
      description: resolveErrorMessage(err, t),
      tone: "destructive",
    });

  const runAction = async <T>(
    fn: () => Promise<T>,
    successTitle: string,
    fallbackErrorTitle?: string,
  ): Promise<T | undefined> => {
    try {
      const res = await fn();
      toastSuccess(successTitle);
      return res;
    } catch (err) {
      toastError(err, fallbackErrorTitle);
      return undefined;
    }
  };

  return { toastSuccess, toastError, runAction };
}
