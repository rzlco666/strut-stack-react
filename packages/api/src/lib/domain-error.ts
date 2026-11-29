import { err, ok, type Result } from "@strut/core";

export type DomainError =
  | { readonly type: "UNAUTHORIZED"; readonly message: string }
  | { readonly type: "FORBIDDEN"; readonly message: string }
  | { readonly type: "ACCOUNT_SUSPENDED"; readonly message: string }
  | { readonly type: "SIGNUP_DISABLED"; readonly message: string }
  | { readonly type: "SELF_ACTION_FORBIDDEN"; readonly message: string }
  | { readonly type: "LAST_SUPER_ADMIN_PROTECTED"; readonly message: string }
  | { readonly type: "SYSTEM_ROLE_PROTECTED"; readonly message: string }
  | { readonly type: "RECORD_NOT_FOUND"; readonly message: string }
  | { readonly type: "NOT_FOUND"; readonly message: string }
  | { readonly type: "CONFLICT"; readonly message: string }
  | {
      readonly type: "VALIDATION_ERROR";
      readonly message: string;
      readonly fieldErrors?: Record<string, string[]>;
    }
  | { readonly type: "CSRF_ORIGIN_MISMATCH"; readonly message: string }
  | { readonly type: "RATE_LIMITED"; readonly message: string }
  | { readonly type: "UNIQUE_VIOLATION"; readonly message: string }
  | { readonly type: "FK_VIOLATION"; readonly message: string }
  | { readonly type: "DB_UNAVAILABLE"; readonly message: string };

export type DbError = Extract<
  DomainError,
  { type: "UNIQUE_VIOLATION" | "FK_VIOLATION" | "DB_UNAVAILABLE" }
>;

function extractPgCode(e: unknown): string | undefined {
  if (typeof e !== "object" || e === null) return undefined;
  const rec = e as { code?: unknown; cause?: unknown };
  if (typeof rec.code === "string") return rec.code;
  if (typeof rec.cause === "object" && rec.cause !== null) {
    const cause = rec.cause as { code?: unknown };
    if (typeof cause.code === "string") return cause.code;
  }
  return undefined;
}

export async function dbTry<T>(
  fn: () => Promise<T>,
  conflictMessage = "Resource already exists",
): Promise<Result<T, DbError>> {
  try {
    return ok(await fn());
  } catch (e) {
    const code = extractPgCode(e);
    if (code === "23505") {
      return err({ type: "UNIQUE_VIOLATION", message: conflictMessage });
    }
    if (code === "23503") {
      return err({
        type: "FK_VIOLATION",
        message: "Referenced resource does not exist",
      });
    }
    console.error("[db:error]", e);
    return err({
      type: "DB_UNAVAILABLE",
      message: "Database operation failed",
    });
  }
}
