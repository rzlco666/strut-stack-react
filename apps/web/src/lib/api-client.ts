import {
  createStrutFetchClient,
  createStrutHooks,
  resolveErrorMessage,
  StrutHttpError,
  toQueryString,
  unwrapResult,
} from "@strut/core/hooks";
import { QueryClient } from "@tanstack/react-query";

let activeWorkspaceHeaderId: string | null = null;

export function setClientWorkspaceId(id: string | null) {
  activeWorkspaceHeaderId = id;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

export const strutApiClient = createStrutFetchClient({
  baseUrl: (import.meta.env.VITE_API_URL as string | undefined) ?? "",
  getWorkspaceId: () => activeWorkspaceHeaderId,
  setWorkspaceId: setClientWorkspaceId,
  onTenantMismatch: () => {
    void queryClient.invalidateQueries({ queryKey: ["strut", "me"] });
  },
  beforeSwitchWorkspace: () => queryClient.cancelQueries(),
});

export const strutHooks = createStrutHooks(strutApiClient);

export {
  resolveErrorMessage,
  StrutHttpError as StrutApiError,
  toQueryString,
  unwrapResult,
};
