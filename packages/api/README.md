# `@strut/api`

Hono Clean Architecture backend kernel, mountable standard admin & enterprise modules, 7 PG-default production batteries, and typed RPC contract for Strut Framework.

## Exports

- `@strut/api` — `createStrutApp`, `createApp`, `createDefaultStrutPorts`, `parseEnv`, observability helpers, module composition helpers, and `StrutModule` / `StrutPorts` / `StrutAppOptions` types.
- `@strut/api/modules` — `createStandardModuleRegistry`, `composeModules`, `coreAdminModuleIds` (9 core modules), `enterpriseModuleIds` (4 enterprise modules), and `STANDARD_MODULE_DESCRIPTORS`.
- `@strut/api/batteries` — Production ports and adapters:
  - **Observability:** `createJsonLogger`, `requestIdMiddleware`, `createHealthHandler`, `registerGracefulShutdown`.
  - **Mailer:** `MailerPort`, `SmtpMailer`, `ResendMailer`, `MemoryMailer`, email templates.
  - **Object Storage:** `StoragePort`, `LocalDiskStorage`, `S3Storage`, `MemoryStorage`.
  - **Background Queue:** `QueuePort`, `PgQueue`, `MemoryQueue`.
  - **Cache & Rate-Limit:** `CachePort`, `RateLimitStore`, `PgCache`, `PgRateLimitStore`, `RedisCache`, `RedisRateLimitStore`, `MemoryCache`, `MemoryRateLimitStore`.
  - **Auth Extensions:** `buildSocialProvidersFromEnv`, TOTP MFA (`generateTotpSecret`, `verifyTotpCode`, `generateBackupCodes`), `WorkspaceInviteService`, `PgWorkspaceInviteStore`, `MemoryWorkspaceInviteStore`.
- `@strut/api/rpc` — `AppType` type export for typed Hono RPC clients (`hc<AppType>`).

## Usage

```ts
import { createStrutApp, type StrutModule } from "@strut/api";
import {
  PgCache,
  PgQueue,
  PgRateLimitStore,
  ResendMailer,
} from "@strut/api/batteries";
import {
  coreAdminModuleIds,
  createStandardModuleRegistry,
} from "@strut/api/modules";

const invoicesModule: StrutModule = {
  id: "invoices",
  basePath: "/invoices",
  permissions: ["invoices:read", "invoices:manage"],
  register(app, ctx) {
    app.get("/", (c) => c.json({ data: [], workspace: c.get("workspaceId") }));
  },
};

export const app = createStrutApp({
  brandName: "Acme Portal",
  modules: [
    ...createStandardModuleRegistry({ include: coreAdminModuleIds }),
    invoicesModule,
  ],
  ports: {
    mailer: new ResendMailer({
      apiKey: process.env.RESEND_API_KEY ?? "",
      defaultFrom: "no-reply@acme.dev",
    }),
    queue: new PgQueue(sqlExecutor),
    cache: new PgCache(sqlExecutor),
    rateLimitStore: new PgRateLimitStore(sqlExecutor),
  },
});
```

## Security & Architecture Notes

- Every module follows 4-layer Clean Architecture (`domain/`, `application/`, `infrastructure/`, `presentation/`) and returns `Result<T, DomainError>` mapped via `respondResult()`.
- Built-in middleware enforces `secureHeaders()`, `bodyLimit()`, strict CSRF origin checks, `X-Workspace-Id` tenant binding, RBAC privilege ceiling (`*:manage`), and SSRF IP-pinned webhooks.
