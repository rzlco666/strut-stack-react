import type { Context, MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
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

export function createCsrfOriginGuard(
  webOrigin: string,
  isProd = false,
): MiddlewareHandler {
  return async (c, next) => {
    if (!MUTATION_METHODS.has(c.req.method)) return next();
    const cookie = c.req.header("cookie");
    if (!cookie) return next();
    const deny = () =>
      respondError(c, {
        type: "CSRF_ORIGIN_MISMATCH",
        message: "Request origin is not allowed",
      });
    if (c.req.header("sec-fetch-site") === "cross-site") return deny();
    const origin = c.req.header("origin");
    if (origin) {
      return origin !== webOrigin ? deny() : next();
    }
    const referer = c.req.header("referer");
    if (referer) {
      try {
        if (new URL(referer).origin !== webOrigin) return deny();
      } catch {
        return deny();
      }
      return next();
    }
    return isProd ? deny() : next();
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
      return respondError(c, {
        type: "RATE_LIMITED",
        message: "Too many requests, please try again later",
      });
    }
    cur.count += 1;
    return next();
  };
}
