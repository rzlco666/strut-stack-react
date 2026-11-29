import type { Context, MiddlewareHandler } from "hono";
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

export function createCsrfOriginGuard(
  webOrigin: string,
  isProd = false,
): MiddlewareHandler {
  return async (c, next) => {
    if (!MUTATION_METHODS.has(c.req.method)) return next();
    const cookie = c.req.header("cookie");
    if (!cookie) return next();
    if (c.req.header("sec-fetch-site") === "cross-site") {
      throw new AppError(
        "CSRF_ORIGIN_MISMATCH",
        "Request origin is not allowed",
        403,
      );
    }
    const origin = c.req.header("origin");
    if (origin) {
      if (origin !== webOrigin) {
        throw new AppError(
          "CSRF_ORIGIN_MISMATCH",
          "Request origin is not allowed",
          403,
        );
      }
      return next();
    }
    const referer = c.req.header("referer");
    if (referer) {
      let refOrigin = "";
      try {
        refOrigin = new URL(referer).origin;
      } catch {
        throw new AppError(
          "CSRF_ORIGIN_MISMATCH",
          "Request origin is not allowed",
          403,
        );
      }
      if (refOrigin !== webOrigin) {
        throw new AppError(
          "CSRF_ORIGIN_MISMATCH",
          "Request origin is not allowed",
          403,
        );
      }
      return next();
    }
    if (isProd) {
      throw new AppError(
        "CSRF_ORIGIN_MISMATCH",
        "Request origin is not allowed",
        403,
      );
    }
    return next();
  };
}

export function createSimpleRateLimit(opts: {
  windowMs: number;
  max: number;
  keyFn: (c: Context) => string;
}): MiddlewareHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return async (c, next) => {
    const now = Date.now();
    if (hits.size > 1000) {
      for (const [k, v] of hits) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const key = opts.keyFn(c);
    const cur = hits.get(key);
    if (!cur || cur.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + opts.windowMs });
      return next();
    }
    if (cur.count >= opts.max) {
      throw new AppError(
        "RATE_LIMITED",
        "Too many requests, please try again later",
        429,
      );
    }
    cur.count += 1;
    return next();
  };
}
