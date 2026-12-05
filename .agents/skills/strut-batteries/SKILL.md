---

name: strut-batteries
description: "Configure or swap Strut's 7 production batteries (observability, mailer, storage, queue, cache/rate-limit, auth extensions, CI/E2E) from @strut/api/batteries into createStrutApp({ ports })."
---

# Strut Production Batteries

Strut ships zero-extra-infra PostgreSQL defaults for production, Memory adapters for dev/test, and optional Redis adapters for horizontal scale. Import every adapter from `@strut/api/batteries` and pass them to `createStrutApp({ ports })` from `@strut/api`.

## Battery matrix

| Battery            | Dev/Test default                      | PG-only production                                                                                                 | Scale-up / External                                 |
| ------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Observability      | `createJsonLogger({ pretty: true })`  | `createJsonLogger()`, `requestIdMiddleware`, `createHealthHandler`, `registerGracefulShutdown`                     | Custom `LoggerPort` writer                          |
| Mailer             | `MemoryMailer`                        | `ResendMailer` or `SmtpMailer` (+ `render*Email` templates)                                                        | Custom `SmtpTransport`                              |
| Storage            | `MemoryStorage` / `LocalDiskStorage`  | `S3Storage` (SigV4: S3, R2, MinIO)                                                                                 | Custom `StoragePort`                                |
| Queue              | `MemoryQueue`                         | `PgQueue(db)` (`strut_jobs`, `SKIP LOCKED`)                                                                        | Custom `QueuePort`                                  |
| Cache & Rate Limit | `MemoryCache`, `MemoryRateLimitStore` | `PgCache(db)` (`strut_cache`), `PgRateLimitStore(db)` (`strut_rate_limits`)                                        | `RedisCache(client)`, `RedisRateLimitStore(client)` |
| Auth Extensions    | `MemoryWorkspaceInviteStore`          | `buildSocialProvidersFromEnv(env)`, TOTP helpers, `WorkspaceInviteService(new PgWorkspaceInviteStore(db), mailer)` | Google/GitHub OAuth                                 |
| CI & E2E           | `bun test`                            | `.github/workflows/ci.yml` (`bun run check:all`) + Playwright (`bun run e2e`)                                      | Sharded CI                                          |

## Step 1 — Wire PG-only production ports

```ts
import { createStrutApp } from "@strut/api";
import {
  createJsonLogger,
  PgCache,
  PgQueue,
  PgRateLimitStore,
  registerGracefulShutdown,
  ResendMailer,
  S3Storage,
} from "@strut/api/batteries";
import { createDb } from "@strut/db";

const db = createDb(env.DATABASE_APP_URL ?? env.DATABASE_URL);
const logger = createJsonLogger({ level: "info" });

const app = createStrutApp({
  db,
  ports: {
    logger,
    mailer: new ResendMailer({
      apiKey: env.RESEND_API_KEY,
      defaultFrom: "noreply@example.com",
    }),
    storage: new S3Storage({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION ?? "auto",
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: true,
    }),
    queue: new PgQueue(db),
    cache: new PgCache(db),
    rateLimitStore: new PgRateLimitStore(db),
  },
});
```

- Swap `ResendMailer` for `new SmtpMailer(smtpConfig)` when using SMTP.
- Attach `registerGracefulShutdown({ closeServer, closeResources, logger })` in the HTTP entrypoint so SIGINT/SIGTERM drain connections cleanly.
- Keep `createStrutApp()` with omitted `ports` in unit tests so `createDefaultStrutPorts()` uses Memory adapters automatically.

## Step 2 — Optional Redis scale-up & Auth extensions

- Scale cache/rate limits across instances by passing a `RedisClientLike` (`get`, `set`, `del`, `incr`, `pexpire`, `pttl`) into `new RedisCache(redis)` and `new RedisRateLimitStore(redis)`.
- Enable OAuth via `buildSocialProvidersFromEnv(process.env)` (`GOOGLE_CLIENT_ID`/`SECRET`, `GITHUB_CLIENT_ID`/`SECRET`).
- Enable MFA using `generateTotpSecret`, `generateTotpUri`, `verifyTotpCode`, and `generateBackupCodes`.
- Enable workspace invitations using `new WorkspaceInviteService(new PgWorkspaceInviteStore(db), mailer)` (`strut_workspace_invites` is RLS-enabled; ensure `db:rls` is applied).

## Step 3 — Verify

```bash
bun test packages/api/src/__tests__/framework-batteries.test.ts
bun run check:security
bun run typecheck
```

## Completion criteria

- Every wired adapter matches `StrutPorts` with zero `any` or non-null assertions in committed code (validate env vars via `parseEnv()` before constructing adapters).
- PG battery tables (`strut_jobs`, `strut_cache`, `strut_rate_limits`, `strut_workspace_invites`) are migrated and RLS is applied to `strut_workspace_invites`.
- Battery tests, `bun run check:security`, and `bun run typecheck` exit 0 with 0 warnings.
