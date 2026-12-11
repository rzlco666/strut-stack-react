import type { StrutDb } from "@strut/db";
import type { Context, Hono } from "hono";
import type { CachePort, RateLimitStore } from "../batteries/cache-ratelimit";
import {
  MemoryCache,
  MemoryRateLimitStore,
} from "../batteries/cache-ratelimit";
import { type MailerPort, MemoryMailer } from "../batteries/mailer";
import {
  createJsonLogger,
  type HealthProbe,
  type LoggerPort,
} from "../batteries/observability";
import type { QueuePort } from "../batteries/queue";
import { MemoryStorage, type StoragePort } from "../batteries/storage";
import type { AuthEnv } from "../lib/auth-middleware";
import type { ApiEnv } from "../lib/env";
export interface StrutPorts {
  logger: LoggerPort;
  mailer: MailerPort;
  storage: StoragePort;
  queue?: QueuePort;
  cache: CachePort;
  rateLimitStore: RateLimitStore;
}

export function createDefaultStrutPorts(
  partial: Partial<StrutPorts> = {},
): StrutPorts {
  return {
    logger: partial.logger ?? createJsonLogger(),
    mailer: partial.mailer ?? new MemoryMailer(),
    storage: partial.storage ?? new MemoryStorage(),
    ...(partial.queue !== undefined ? { queue: partial.queue } : {}),
    cache: partial.cache ?? new MemoryCache(),
    rateLimitStore: partial.rateLimitStore ?? new MemoryRateLimitStore(),
  };
}

export interface StrutModuleContext {
  readonly env: ApiEnv;
  readonly db: StrutDb | null;
  readonly ports: StrutPorts;
  readonly resolveMeAfterSwitch: (c: Context<AuthEnv>) => Promise<Response>;
}

export interface StrutModule {
  readonly id: string;
  readonly basePath: string;
  readonly permissions: readonly string[];
  readonly public?: boolean;
  register(app: Hono<AuthEnv>, ctx: StrutModuleContext): void;
}

export interface PublicSettingsConfig {
  brandName?: string;
  tagline?: string;
  allowPublicSignUp?: boolean;
  glassIntensity?: "liquid" | "frosted" | "minimal";
  maintenanceMode?: boolean;
}

export interface StrutAppOptions {
  env?: ApiEnv;
  db?: StrutDb | null;
  ports?: Partial<StrutPorts>;
  brandName?: string;
  publicSettings?: PublicSettingsConfig;
  healthProbe?: HealthProbe;
  modules?: readonly StrutModule[];
  overrides?: readonly StrutModule[];
  excludeModules?: readonly string[];
  mountAuthRoutes?: boolean;
  requireAuth?: boolean;
  /** Coalesce repo round-trips; default on when `env.NODE_ENV === "production"`. */
  requestTenantTransaction?: boolean;
}
