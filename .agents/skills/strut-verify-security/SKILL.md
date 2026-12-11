---

name: strut-verify-security
description: "Run full Strut verification gates, static and behavioral security regression checks, and live PostgreSQL RLS isolation tests before completing a change or release."
---

# Strut Verification & Security Audit

Require 0 errors AND 0 warnings across every gate. Re-run affected gates after any final edit.

## Step 1 — Run full static, unit, MCP, and build gates

```bash
bun run check:all
```

This executes in order:

1. `bun run lint` (`biome check .`)
2. `bun run typecheck` (`turbo run typecheck && tsc -p scripts/tsconfig.json --noEmit`)
3. `bun run check:hex` (zero hardcoded hex in `packages/ui-web/src` and `apps/web/src`)
4. `bun run check:security` (all 11 static security invariants)
5. `bun test`
6. `bun run mcp:test` (stdio smoke test)
7. `bun run build`

## Step 2 — Run live PostgreSQL & RLS gate

Required whenever modifying `packages/db`, Drizzle repositories, RLS policies, or migrations:

```bash
bun run db:push
bun run --filter @strut/db db:rls
bun run db:seed
RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts
```

When a live PostgreSQL instance or `.env` credentials are unavailable, explicitly report live Postgres/RLS checks as **not runtime-tested** instead of claiming a full PASS.

## Step 3 — Audit static and behavioral security invariants

Confirm every touched file upholds the 11 static invariants enforced by `scripts/check-security.ts`:

1. `no-drizzle-spread-set`: explicitly whitelist columns in `.set({ ... })` (never spread `...input`).
2. `require-escape-like`: wrap search patterns in `escapeLike()` on every `ilike()` call.
3. `no-promise-all-on-tx`: `await` queries sequentially on `tx` inside `db.transaction()`, `withTenantDb()`, and `withSystemDb()`.
4. `groups-privilege-ceiling`: `GroupsService` enforces `checkCanAssignRoles` on `setMembers`, `setRoles`, and `remove`.
5. `no-workspaceid-in-update-schema`: omit `workspaceId` from every `Update*Schema`.
6. `no-dom-xss-sink`: keep `apps/web/src` and `packages/ui-web/src` free of `dangerouslySetInnerHTML`, `.innerHTML =`, `document.write(`, `eval(`, and `new Function(`.
7. `mcp-no-stdout-log`: write MCP diagnostics to `console.error()` only (zero `console.log()` in `packages/mcp-server/src/**`).
8. `mcp-bounded-strings`: add `.max()` to every `z.string()` in `packages/mcp-server/src/tools.ts`.
9. `mcp-realpath-containment`: preserve `realpathSync()` containment in `packages/mcp-server/src/paths.ts`.
10. `tenant-maintenance-guard`: `tenantContextMiddleware` enforces `503 MAINTENANCE_MODE` when `authUser.maintenanceMode` is true (with platform-admin and `settings:manage` bypass).

Verify behavioral invariants on touched auth, RBAC, tenant, or webhook paths:

- **Delegated-actor authorization tests**: test service-layer privilege ceilings with an actor that passes route middleware (e.g., `groups:manage` without `*:*`), asserting `403` on higher-privilege targets AND `200` on permitted targets.
- **SSRF & secret masking**: validate outbound webhook URLs with `isSafeWebhookUrl` + IP-pinned `postSafeWebhook` (`safe-https.ts`), and mask webhook secrets on `GET`/`PATCH`.
- **Tenant & route edges**: enforce `requirePermission("<res>:<act>")`, `Cache-Control: no-store` on private routes, and `X-Workspace-Id` guard (`409 TENANT_MISMATCH`).

## Completion criteria

- `bun run check:all` exits 0 with 0 errors and 0 warnings.
- Live PostgreSQL + RLS suite exits 0 (when DB/Drizzle paths were touched), or is explicitly flagged as **not runtime-tested** if no DB is available.
- All 11 static invariants and any relevant behavioral regression tests pass without weakened assertions or skipped checks.
