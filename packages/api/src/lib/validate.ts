import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { z } from "zod";
import { formatZodFieldErrors } from "./errors";

export function validate<
  T extends keyof ValidationTargets,
  S extends z.ZodType,
>(target: T, schema: S) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Validation failed",
            fieldErrors: formatZodFieldErrors(result.error),
          },
        },
        400,
      );
    }
    return undefined;
  });
}
