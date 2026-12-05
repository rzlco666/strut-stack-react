import type { ErrorCode, Result } from "@strut/core";
import type { Context, TypedResponse } from "hono";
import type { JSONParsed } from "hono/utils/types";
import type { DomainError } from "./domain-error";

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
  RECORD_NOT_FOUND: { status: 404, code: "RECORD_NOT_FOUND" },
  NOT_FOUND: { status: 404, code: "NOT_FOUND" },
  CONFLICT: { status: 409, code: "CONFLICT" },
  VALIDATION_ERROR: { status: 400, code: "VALIDATION_ERROR" },
  CSRF_ORIGIN_MISMATCH: { status: 403, code: "CSRF_ORIGIN_MISMATCH" },
  RATE_LIMITED: { status: 429, code: "RATE_LIMITED" },
  QUOTA_EXCEEDED: { status: 409, code: "QUOTA_EXCEEDED" },
  WORKSPACE_SUSPENDED: { status: 403, code: "WORKSPACE_SUSPENDED" },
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
