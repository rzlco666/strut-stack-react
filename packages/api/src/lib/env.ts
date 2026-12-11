import { err, ok, type Result } from "@strut/core";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z
    .string()
    .url()
    .refine((u) => !u.includes("*"), "WEB_ORIGIN cannot be wildcard")
    .default("http://localhost:5173"),
  DATABASE_URL: z.string().optional(),
  DATABASE_APP_URL: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().optional(),
  BETTER_AUTH_URL: z.string().optional(),
});

export type ApiEnv = z.infer<typeof EnvSchema>;
export type EnvError = {
  readonly type: "ENV_INVALID";
  readonly message: string;
};

export function parseEnv(
  raw: Record<string, string | undefined>,
): Result<ApiEnv, EnvError> {
  if (raw.USE_MEMORY_REPO === "true") {
    return err({
      type: "ENV_INVALID",
      message:
        "FATAL: USE_MEMORY_REPO is removed; use embedded PGlite or PostgreSQL",
    });
  }
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    return err({
      type: "ENV_INVALID",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    });
  }
  const env = parsed.data;
  if (env.NODE_ENV === "production" && !raw.WEB_ORIGIN) {
    return err({
      type: "ENV_INVALID",
      message: "FATAL: WEB_ORIGIN is required in production",
    });
  }
  if (!(env.DATABASE_URL && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL)) {
    return err({
      type: "ENV_INVALID",
      message:
        "FATAL: DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are required",
    });
  }
  if (env.BETTER_AUTH_SECRET.length < 32) {
    return err({
      type: "ENV_INVALID",
      message: "FATAL: BETTER_AUTH_SECRET must be at least 32 characters",
    });
  }
  return ok(env);
}

export const EMBEDDED_PGLITE_DATABASE_URL = "pglite://embedded";

const DEV_AUTH_SECRET = "dev-secret-key-at-least-32-chars!!";

export type PreparedApiEnv = {
  readonly raw: Record<string, string | undefined>;
  readonly useEmbeddedPglite: boolean;
};

/** Dev without Postgres: embed PGlite (legacy USE_MEMORY_REPO is ignored). */
export function prepareApiProcessEnv(
  source: Record<string, string | undefined>,
): PreparedApiEnv {
  const nodeEnv = source.NODE_ENV ?? "development";
  if (
    nodeEnv === "production" ||
    (source.DATABASE_URL !== undefined && source.DATABASE_URL.length > 0)
  ) {
    return { raw: source, useEmbeddedPglite: false };
  }
  const port = source.PORT ?? "3001";
  return {
    useEmbeddedPglite: true,
    raw: {
      ...source,
      DATABASE_URL: EMBEDDED_PGLITE_DATABASE_URL,
      BETTER_AUTH_SECRET: source.BETTER_AUTH_SECRET ?? DEV_AUTH_SECRET,
      BETTER_AUTH_URL: source.BETTER_AUTH_URL ?? `http://localhost:${port}`,
    },
  };
}
