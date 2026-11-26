import { createAuthClient } from "better-auth/react";

const baseURL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  window.location.origin;

export const authClient = createAuthClient({ baseURL });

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
