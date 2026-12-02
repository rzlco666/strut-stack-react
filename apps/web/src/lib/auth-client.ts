import { useQuery } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/react";

const baseURL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  window.location.origin;

export const authClient = createAuthClient({ baseURL });

export const authSessionQueryKey = ["strut", "session"] as const;

export function useAuthSession() {
  return useQuery({
    queryKey: authSessionQueryKey,
    queryFn: async () => {
      const res = await authClient.getSession();
      return res.data ?? null;
    },
    retry: false,
    staleTime: 15_000,
  });
}

export function extractAuthErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "UNAUTHORIZED";
  const record = err as Record<string, unknown>;
  if (typeof record.code === "string") return record.code;
  const nested = record.error;
  if (nested && typeof nested === "object") {
    const code = (nested as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }
  return "UNAUTHORIZED";
}
