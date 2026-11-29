import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  USE_MEMORY_REPO: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z
    .string()
    .url()
    .refine((u) => !u.includes("*"), "WEB_ORIGIN cannot be wildcard")
    .default("http://localhost:5173"),
  DATABASE_URL: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().optional(),
  BETTER_AUTH_URL: z.string().optional(),
});

export type ApiEnv = z.infer<typeof EnvSchema>;

export function parseEnv(raw: Record<string, string | undefined>): ApiEnv {
  const env = EnvSchema.parse(raw);
  if (env.USE_MEMORY_REPO && env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: USE_MEMORY_REPO=true is forbidden when NODE_ENV=production",
    );
  }
  if (env.NODE_ENV === "production" && !raw.WEB_ORIGIN) {
    throw new Error("FATAL: WEB_ORIGIN is required in production");
  }
  if (!env.USE_MEMORY_REPO) {
    if (!env.DATABASE_URL || !env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL) {
      throw new Error(
        "FATAL: DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are required when USE_MEMORY_REPO=false",
      );
    }
    if (env.BETTER_AUTH_SECRET.length < 32) {
      throw new Error(
        "FATAL: BETTER_AUTH_SECRET must be at least 32 characters when USE_MEMORY_REPO=false",
      );
    }
  }
  return env;
}
