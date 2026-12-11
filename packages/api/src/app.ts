import type { StrutDb } from "@strut/db";
import type { HealthProbe } from "./batteries/observability";
import { createStrutApp } from "./kernel/create-strut-app";
import type { StrutPorts } from "./kernel/module";
import { type ApiEnv, parseEnv } from "./lib/env";
import { createStandardModuleRegistry } from "./modules/registry";

export interface AppDeps {
  env?: ApiEnv;
  db?: StrutDb | null;
  ports?: Partial<StrutPorts>;
  publicBrandName?: string;
  healthProbe?: HealthProbe;
}

function resolveEnv(deps: AppDeps): ApiEnv {
  if (deps.env) return deps.env;
  const parsed = parseEnv(process.env);
  if (!parsed.ok) {
    console.error("[env:invalid]", parsed.error.message);
    process.exit(1);
  }
  return parsed.data;
}

export function createApp(deps: AppDeps = {}) {
  const env = resolveEnv(deps);
  return createStrutApp({
    env,
    modules: createStandardModuleRegistry(),
    ...(deps.db !== undefined ? { db: deps.db } : {}),
    ...(deps.ports !== undefined ? { ports: deps.ports } : {}),
    ...(deps.publicBrandName !== undefined
      ? { brandName: deps.publicBrandName }
      : {}),
    ...(deps.healthProbe !== undefined
      ? { healthProbe: deps.healthProbe }
      : {}),
  });
}

export type AppType = ReturnType<typeof createApp>;
