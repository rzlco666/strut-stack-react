import { zValidator } from "@hono/zod-validator";
import type { ErrorCode, Result } from "@strut/core";
import type { Context, TypedResponse, ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import type { JSONParsed } from "hono/utils/types";
import type { z } from "zod";
import { ZodError } from "zod";
import type { AuthContextUser, AuthEnv } from "../shared/ports";
import type { DomainError } from "./domain-error";

export function tenant(c: Context<AuthEnv>): string {
  return c.get("authUser").activeWorkspaceId;
}

export function actor(c: Context<AuthEnv>): AuthContextUser {
  return c.get("authUser");
}

export type ErrorStatusCode = 400 | 401 | 403 | 404 | 409 | 429 | 503;

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

export type ErrorResponse = Response &
  TypedResponse<ApiErrorBody, ErrorStatusCode, "json">;

export type ResultResponse<T> =
  | (Response & TypedResponse<JSONParsed<T>, 200 | 201, "json">)
  | ErrorResponse;

const ERROR_MAP: Record<
  DomainError["type"],
  { readonly status: ErrorStatusCode; readonly code: ErrorCode }
> = {
  UNAUTHORIZED: { status: 401, code: "UNAUTHORIZED" },
  FORBIDDEN: { status: 403, code: "FORBIDDEN" },
  ACCOUNT_SUSPENDED: { status: 403, code: "ACCOUNT_SUSPENDED" },
  SIGNUP_DISABLED: { status: 403, code: "SIGNUP_DISABLED" },
  SELF_ACTION_FORBIDDEN: { status: 400, code: "SELF_ACTION_FORBIDDEN" },
  LAST_SUPER_ADMIN_PROTECTED: {
    status: 400,
    code: "LAST_SUPER_ADMIN_PROTECTED",
  },
  SYSTEM_ROLE_PROTECTED: { status: 400, code: "SYSTEM_ROLE_PROTECTED" },
  NOT_FOUND: { status: 404, code: "NOT_FOUND" },
  CONFLICT: { status: 409, code: "CONFLICT" },
  VALIDATION_ERROR: { status: 400, code: "VALIDATION_ERROR" },
  CSRF_ORIGIN_MISMATCH: { status: 403, code: "CSRF_ORIGIN_MISMATCH" },
  RATE_LIMITED: { status: 429, code: "RATE_LIMITED" },
  QUOTA_EXCEEDED: { status: 409, code: "QUOTA_EXCEEDED" },
  WORKSPACE_SUSPENDED: { status: 403, code: "WORKSPACE_SUSPENDED" },
  MAINTENANCE_MODE: { status: 503, code: "MAINTENANCE_MODE" },
  TENANT_MISMATCH: { status: 409, code: "TENANT_MISMATCH" },
  NO_WORKSPACE_ACCESS: { status: 403, code: "NO_WORKSPACE_ACCESS" },
  UNIQUE_VIOLATION: { status: 409, code: "CONFLICT" },
  FK_VIOLATION: { status: 400, code: "VALIDATION_ERROR" },
  DB_UNAVAILABLE: { status: 503, code: "INTERNAL_ERROR" },
};

export function respondError(c: Context, error: DomainError): ErrorResponse {
  const mapped = ERROR_MAP[error.type];
  return c.json(
    {
      error: {
        code: mapped.code,
        message: error.message,
        ...(error.type === "VALIDATION_ERROR" && error.fieldErrors
          ? { fieldErrors: error.fieldErrors }
          : {}),
      },
    },
    mapped.status,
  );
}

export function respondResult<T>(
  c: Context,
  res: Result<T, DomainError>,
  status: 200 | 201 = 200,
): ResultResponse<T> {
  return res.ok ? c.json(res.data, status) : respondError(c, res.error);
}

/** JSON body for mutations with no payload (revoke, reset, mark-read, etc.). */
const VOID_SUCCESS = { success: true as const };

export function respondVoidResult(
  c: Context,
  res: Result<void, DomainError>,
): ResultResponse<{ success: true }> {
  return res.ok ? c.json(VOID_SUCCESS, 200) : respondError(c, res.error);
}

export function formatZodFieldErrors(err: {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const key = issue.path.map(String).join(".") || "_root";
    fieldErrors[key] ??= [];
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

function validationErrorBody(err: {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}) {
  return {
    error: {
      code: "VALIDATION_ERROR" as const,
      message: "Validation failed",
      fieldErrors: formatZodFieldErrors(err),
    },
  };
}

export function validate<
  T extends keyof ValidationTargets,
  S extends z.ZodType,
>(target: T, schema: S) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      return c.json(validationErrorBody(result.error), 400);
    }
    return undefined;
  });
}

const HTTP_4XX_ERROR: Record<
  number,
  { readonly code: ErrorCode; readonly message: string }
> = {
  400: { code: "VALIDATION_ERROR", message: "Invalid request" },
  401: { code: "UNAUTHORIZED", message: "Authentication required" },
  403: { code: "FORBIDDEN", message: "Forbidden" },
  404: { code: "NOT_FOUND", message: "Resource not found" },
  409: { code: "CONFLICT", message: "Conflict" },
  413: { code: "VALIDATION_ERROR", message: "Payload too large" },
  429: { code: "RATE_LIMITED", message: "Too many requests" },
};

export function handleApiError(err: unknown, c: Context) {
  if (err instanceof HTTPException && err.status >= 400 && err.status < 500) {
    const mapped = HTTP_4XX_ERROR[err.status] ?? {
      code: "VALIDATION_ERROR" as const,
      message: "Invalid request",
    };
    return c.json(
      {
        error: {
          code: mapped.code,
          message: mapped.message,
        },
      },
      err.status,
    );
  }
  if (err instanceof ZodError) {
    return c.json(validationErrorBody(err), 400);
  }
  console.error("[api:error]", err);
  return c.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
      },
    },
    500,
  );
}
