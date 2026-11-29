import { z } from "zod";

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  ACCOUNT_SUSPENDED: "ACCOUNT_SUSPENDED",
  SIGNUP_DISABLED: "SIGNUP_DISABLED",
  SELF_ACTION_FORBIDDEN: "SELF_ACTION_FORBIDDEN",
  LAST_SUPER_ADMIN_PROTECTED: "LAST_SUPER_ADMIN_PROTECTED",
  SYSTEM_ROLE_PROTECTED: "SYSTEM_ROLE_PROTECTED",
  RECORD_NOT_FOUND: "RECORD_NOT_FOUND",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CSRF_ORIGIN_MISMATCH: "CSRF_ORIGIN_MISMATCH",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;
