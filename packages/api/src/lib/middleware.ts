import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { AppError } from "./errors";

export function createCorsMiddleware(webOrigin: string) {
  return cors({
    origin: webOrigin,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  });
}

const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function createCsrfOriginGuard(webOrigin: string): MiddlewareHandler {
  return async (c, next) => {
    if (!MUTATION_METHODS.has(c.req.method)) return next();
    const origin = c.req.header("origin");
    const cookie = c.req.header("cookie");
    if (cookie && origin && origin !== webOrigin) {
      throw new AppError(
        "CSRF_ORIGIN_MISMATCH",
        "Request origin is not allowed",
        403,
      );
    }
    return next();
  };
}
