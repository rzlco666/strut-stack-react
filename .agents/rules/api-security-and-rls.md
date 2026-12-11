---

name: api-security-and-rls
description: "Enforces 4-layer Clean Architecture, pluggable kernel composition, PostgreSQL RLS multi-tenancy, and static security invariants when modifying packages/api, packages/db, or CRUD schemas."
---

# API Clean Architecture, Multi-Tenancy RLS & Security

## 4-Layer Clean Architecture

Keep every API module under `packages/api/src/modules/<slug>/` split into 4 layers:

- `domain/*.port.ts` — repository interfaces and domain types.
- `application/*.service.ts` — business rules, RBAC ceiling checks, and quota checks.
- `infrastructure/*.drizzle.ts` — Drizzle/Postgres adapters only (PGlite in dev when `DATABASE_URL` is unset).
- `presentation/*.routes.ts` — chained Hono sub-app routes using `validate()` and `respondResult()`.

Additional module rules:

- **CRUD scaffolding**: Generate new full-stack modules via `bun run gen:crud` (wires all 8 `@strut:gen:*` markers) instead of hand-wiring partial slices.
- **Postgres write hygiene**: Wrap multi-write mutations (`DELETE + INSERT`, sequence generation) in `db.transaction()` with `new Set()` deduplication, and add explicit `LIMIT` + `.orderBy()` on queries.
- **Pluggable kernel & batteries**: Compose apps via `createStrutApp` (`packages/api/src/kernel/create-strut-app.ts`), `StrutModule`, and `StrutPorts` (`packages/api/src/kernel/module.ts`), importing modules from `@strut/api/modules` (`composeModules`, `createStandardModuleRegistry`) and PG-default batteries from `@strut/api/batteries` (`PgCache`, `PgRateLimitStore`, `PgQueue`, `PgWorkspaceInviteStore`, plus optional Redis/S3/Resend/SMTP adapters).

## Multi-Tenancy Defense-in-Depth & RLS

Every tenant-scoped module (all 12 core modules plus `gen:crud` outputs; `profile` stays user-global) enforces isolation across 4 layers:

1. **Compile-time ports**: Require `workspaceId` on every tenant-scoped repository port method.
2. **Application filter**: Filter every SQL read and write with `WHERE workspace_id = ?` (`id = workspaceId` for `app_settings`).
3. **PostgreSQL Native RLS**: Call `.enableRLS()` and attach `tenantRlsPolicy(tableName, col)` (`packages/db/src/schema/rls.ts`, using `sql.raw` column names). Apply `FORCE ROW LEVEL SECURITY` and the `strut_app` role via `applyRlsPolicies` (`packages/db/src/rls-runner.ts` / `bun run --filter @strut/db db:rls`).
4. **Session binding**: Run tenant queries inside `withTenantDb()` (`SET LOCAL app.tenant_id`). Reserve `withSystemDb()` strictly for auth and bootstrap paths.

- **Sequential `tx` execution**: Always `await` queries sequentially on a single `tx` inside `db.transaction()`, `withTenantDb()`, or `withSystemDb()`. Reserve `Promise.all` for independent pool queries outside transactions (`check:security` enforces `no-promise-all-on-tx`).
- **Drizzle adapters**: Never call `this.db.select|insert|update|delete|execute` in `*.drizzle.ts`; route through `withTenantDb` / `withSystemDb` so `requestTenantTransaction` stays safe on PGlite (`no-raw-drizzle-db`).
- **Workspace context guards**: Bind active tenant to `session.activeWorkspaceId` via `POST /api/workspaces/switch`. Preserve `X-Workspace-Id` mismatch rejection (`409 TENANT_MISMATCH`, header included in CORS `allowHeaders`), tenant quotas (`409 QUOTA_EXCEEDED`), and suspended workspace lock (`403 WORKSPACE_SUSPENDED`).

## Security Invariants (`bun run check:security`)

Keep all 11 static checks in `scripts/check-security.ts` and runtime security guards passing:

- **Explicit `.set()` whitelist**: List every updated column explicitly in Drizzle `.set({ col: input.col })` (never spread `...input`).
- **Immutable `workspaceId`**: Omit `workspaceId` from every `Update*Schema` in `packages/core/src/schemas/*.ts`.
- **Safe `LIKE` queries**: Wrap every `ilike()` search value with `escapeLike()`.
- **Route & RBAC guards**: Protect every API route with `requirePermission("<res>:<act>")`, preserve anti-self-lockout and `LAST_SUPER_ADMIN_PROTECTED`, and enforce `*:manage` privilege ceilings via `checkCanGrantPermissions` / `checkCanAssignRoles` (`packages/api/src/lib/privilege-guard.ts`), including `GroupsService` (`setMembers`, `setRoles`, `remove` via `requireGroupPrivilegeCeiling`).
- **Approvals & webhooks**: Preserve maker-checker approval checks, return masked webhook secrets on `GET`/`PATCH`, validate webhook URLs with `isSafeWebhookUrl` (`@strut/core`), and dispatch webhooks via IP-pinned `postSafeWebhook` (`packages/api/src/lib/safe-https.ts`).
- **Auth & transport hardening**: Revoke active sessions on password change/reset, emit `Cache-Control: no-store` on private responses, and keep `secureHeaders()`, `bodyLimit()`, strict CSRF origin guard, and fail-fast `parseEnv()` active in `createStrutApp`.
- **Request tenant tx**: Production and the PGlite harness enable `tenantTransactionMiddleware`; handlers must not bypass the active session with raw pool access or parallel work on the same `tx` (`no-promise-all-in-services` in `modules/**/application`).
