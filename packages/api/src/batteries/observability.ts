import type { Context, MiddlewareHandler } from "hono";
import type { AuthEnv } from "../lib/auth-middleware";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LoggerPort {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): LoggerPort;
}

export interface JsonLoggerOptions {
  level?: LogLevel;
  pretty?: boolean;
  redactKeys?: readonly string[];
  writer?: (line: string, level: LogLevel) => void;
  bindings?: Record<string, unknown>;
}

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const DEFAULT_REDACT_KEYS = [
  "password",
  "secret",
  "token",
  "authorization",
  "cookie",
] as const;

const REDACTED_VALUE = "[REDACTED]";

function shouldRedactKey(key: string, patterns: readonly string[]): boolean {
  const lower = key.toLowerCase();
  return patterns.some((p) => lower === p || lower.includes(p));
}

function sanitizeValue(
  value: unknown,
  patterns: readonly string[],
  seen: WeakSet<object>,
): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== "object") return value;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, patterns, seen));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = shouldRedactKey(k, patterns)
      ? REDACTED_VALUE
      : sanitizeValue(v, patterns, seen);
  }
  return out;
}

export function createJsonLogger(options: JsonLoggerOptions = {}): LoggerPort {
  const minRank = LEVEL_RANK[options.level ?? "info"];
  const pretty = options.pretty ?? false;
  const patterns = (options.redactKeys ?? DEFAULT_REDACT_KEYS).map((k) =>
    k.toLowerCase(),
  );
  const baseBindings = options.bindings ?? {};
  const writer =
    options.writer ??
    ((line: string, level: LogLevel) => {
      if (level === "error") console.error(line);
      else if (level === "warn") console.warn(line);
      else console.log(line);
    });

  const emit = (
    level: LogLevel,
    message: string,
    meta?: Record<string, unknown>,
  ) => {
    if (LEVEL_RANK[level] < minRank) return;
    const merged: Record<string, unknown> = {
      time: new Date().toISOString(),
      level,
      msg: message,
      ...baseBindings,
      ...(meta ?? {}),
    };
    const sanitized = sanitizeValue(merged, patterns, new WeakSet<object>());
    const line = pretty
      ? JSON.stringify(sanitized, null, 2)
      : JSON.stringify(sanitized);
    writer(line, level);
  };

  return {
    debug: (message, meta) => emit("debug", message, meta),
    info: (message, meta) => emit("info", message, meta),
    warn: (message, meta) => emit("warn", message, meta),
    error: (message, meta) => emit("error", message, meta),
    child: (bindings) =>
      createJsonLogger({
        level: options.level ?? "info",
        pretty,
        redactKeys: patterns,
        writer,
        bindings: { ...baseBindings, ...bindings },
      }),
  };
}

function sanitizeRequestId(raw: string | undefined): string {
  if (!raw) return crypto.randomUUID();
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 128) {
    return crypto.randomUUID();
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) {
      return crypto.randomUUID();
    }
  }
  return trimmed;
}

export function requestIdMiddleware(): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const id = sanitizeRequestId(c.req.header("x-request-id"));
    c.set("requestId", id);
    await next();
    c.header("X-Request-Id", id);
  };
}

export type HealthProbe = () => Promise<boolean>;

export function createHealthHandler(dbProbe?: HealthProbe) {
  const startedAt = Date.now();
  return async (c: Context) => {
    const uptimeSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const timestamp = new Date().toISOString();
    if (!dbProbe) {
      return c.json(
        {
          status: "ok" as const,
          db: "memory" as const,
          uptimeSec,
          timestamp,
        },
        200,
      );
    }
    try {
      const okProbe = await dbProbe();
      if (okProbe) {
        return c.json(
          {
            status: "ok" as const,
            db: "ok" as const,
            uptimeSec,
            timestamp,
          },
          200,
        );
      }
    } catch {
      // Probe failure maps cleanly to 503 degraded below.
    }
    return c.json(
      {
        status: "degraded" as const,
        db: "error" as const,
        uptimeSec,
        timestamp,
      },
      503,
    );
  };
}

export interface GracefulShutdownOptions {
  closeServer: () => Promise<void> | void;
  closeResources?: () => Promise<void> | void;
  logger: LoggerPort;
  timeoutMs?: number;
  exitFn?: (code: number) => void;
}

export function registerGracefulShutdown(
  options: GracefulShutdownOptions,
): () => void {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const exitFn = options.exitFn ?? ((code: number) => process.exit(code));
  let shuttingDown = false;

  const handleSignal = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    options.logger.info("Graceful shutdown initiated", { signal });

    const timer = setTimeout(() => {
      options.logger.error("Graceful shutdown timed out", {
        signal,
        timeoutMs,
      });
      exitFn(1);
    }, timeoutMs);

    void (async () => {
      try {
        await options.closeServer();
        if (options.closeResources) {
          await options.closeResources();
        }
        clearTimeout(timer);
        options.logger.info("Graceful shutdown complete", { signal });
        exitFn(0);
      } catch (error) {
        clearTimeout(timer);
        options.logger.error("Graceful shutdown failed", {
          signal,
          error: error instanceof Error ? error.message : String(error),
        });
        exitFn(1);
      }
    })();
  };

  process.on("SIGTERM", handleSignal);
  process.on("SIGINT", handleSignal);

  return () => {
    process.off("SIGTERM", handleSignal);
    process.off("SIGINT", handleSignal);
  };
}
