import type { Context, MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import {
  MemoryRateLimitStore,
  type RateLimitStore,
} from "../batteries/cache-ratelimit";
import { respondError } from "./respond";

export function createCorsMiddleware(webOrigin: string) {
  return cors({
    origin: webOrigin,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Workspace-Id"],
  });
}

const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

function isOriginAllowed(
  c: Context,
  webOrigin: string,
  isProd: boolean,
): boolean {
  if (c.req.header("sec-fetch-site") === "cross-site") return false;
  const origin = c.req.header("origin");
  if (origin) return origin === webOrigin;
  const referer = c.req.header("referer");
  if (!referer) return !isProd;
  try {
    return new URL(referer).origin === webOrigin;
  } catch {
    return false;
  }
}

export function createCsrfOriginGuard(
  webOrigin: string,
  isProd = false,
): MiddlewareHandler {
  return async (c, next) => {
    if (!MUTATION_METHODS.has(c.req.method)) return next();
    if (!c.req.header("cookie")) return next();
    if (!isOriginAllowed(c, webOrigin, isProd)) {
      return respondError(c, {
        type: "CSRF_ORIGIN_MISMATCH",
        message: "Request origin is not allowed",
      });
    }
    return next();
  };
}

export function createSimpleRateLimit(opts: {
  windowMs: number;
  max: number;
  keyFn: (c: Context) => string;
  store?: RateLimitStore;
}): MiddlewareHandler {
  const store = opts.store ?? new MemoryRateLimitStore();
  return async (c, next) => {
    const key = opts.keyFn(c);
    const res = await store.consume(key, opts.max, opts.windowMs);
    c.header("X-RateLimit-Remaining", String(res.remaining));
    c.header("X-RateLimit-Reset", String(Math.ceil(res.resetAt / 1000)));
    if (!res.allowed) {
      return respondError(c, {
        type: "RATE_LIMITED",
        message: "Too many requests, please try again later",
      });
    }
    return next();
  };
}
