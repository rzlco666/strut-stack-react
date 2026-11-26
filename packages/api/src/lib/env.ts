import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  USE_MEMORY_REPO: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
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
  if (!env.USE_MEMORY_REPO) {
    if (!env.DATABASE_URL || !env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL) {
      throw new Error(
        "FATAL: DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are required when USE_MEMORY_REPO=false",
      );
    }
  }
  return env;
}
