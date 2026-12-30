# Strut Framework

Upgradable, Laravel-style full-stack TypeScript agency framework built for **Bun `1.4.5`** — combining versioned `@strut/*` packages, Clean Architecture, PostgreSQL Native RLS multi-tenancy, 150 OKLCH UI components, production batteries, a consumer CLI, and a standalone MCP server.

Instead of copy-pasting a monolithic starter into every client project, client apps install versioned `@strut/*` packages over a thin skeleton (`templates/client-app`). Security patches, Auth/RLS improvements, and new UI primitives flow downstream cleanly via `bun update @strut/*`.

## Package Map

| Package / Directory                                  | Version  | Purpose                                                                | Subpath Exports / Bins                                                    |
| :--------------------------------------------------- | :------- | :--------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| [`@strut/tokens`](packages/tokens/README.md)         | `0.2.0`  | OKLCH CSS variables, 5 presets, 11 accents, radii, springs, typography | `.`, `./tokens.css`                                                       |
| [`@strut/ui-web`](packages/ui-web/README.md)         | `0.2.0`  | 148 cataloged React 19 / Base UI components, DataTable v8, motion      | `.`, `./command-palette`, `./data-table`, `./catalog.json`                |
| [`@strut/core`](packages/core/README.md)             | `0.2.0`  | Zod v4 schemas, `Result<T, E>`, RBAC, branded IDs, `createI18n()`      | `.`, `./hooks` (client-only)                                              |
| [`@strut/db`](packages/db/README.md)                 | `0.2.0`  | Composed Drizzle PG schema, RLS helpers, migrator, seeds               | `.`, `./schema`, `./rls`, `./migrate`, `./seed-data`, `./seed-enterprise` |
| [`@strut/api`](packages/api/README.md)               | `0.2.0`  | Hono kernel (`createStrutApp`), Clean Arch modules, 7 batteries, RPC   | `.`, `./modules`, `./batteries`, `./rpc`                                  |
| [`@strut/admin-ui`](packages/admin-ui/README.md)     | `0.2.0`  | Mountable, overridable `<StrutAdminShell>` & admin page registry       | `.`                                                                       |
| [`@strut/cli`](packages/cli/README.md)               | `0.2.0`  | Scaffolder, consumer CRUD generator, RLS runner, `eject`, `upgrade`    | `.` · bins: `strut`, `create-strut`                                       |
| [`@strut/mcp-server`](packages/mcp-server/README.md) | `0.2.0`  | Standalone stdio MCP server for design tokens, UI catalog & recipes    | `.` · bin: `strut-mcp`                                                    |
| `apps/web` (`@strut/web`)                            | private  | Reference application (Vite + React 19 + TanStack Router, 12 routes)   | —                                                                         |
| `templates/client-app`                               | template | Thin consumer starter skeleton (Vite, Drizzle, Hono, Playwright E2E)   | —                                                                         |

**Dependency DAG:** `tokens -> core -> db -> api -> web` and `tokens -> ui-web -> admin-ui` (`core -> admin-ui`), with `cli` and `mcp-server` standalone.

## Quick Start: Framework Development (Monorepo)

### Local dev (embedded PGlite, no Docker Postgres required)

```powershell
bun install
bun run dev
```

When `DATABASE_URL` is unset, the API boots **embedded PGlite** (migrated, RLS-applied, seeded).

- **Web:** `http://localhost:5173` (proxies `/api` to `http://localhost:3001`)
- **API:** `http://localhost:3001`
- **Seed accounts (PGlite / Postgres):**
  - Platform admin: `platform.admin@strut.dev` / `Admin123!`

### PostgreSQL Mode (production / CI)

Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL` in `.env`, then push schema, apply Native RLS policies, and seed:

```powershell
bun run db:push
bun run --filter @strut/db db:rls
bun run db:seed
```

### Environment Variables (Policy & A11y)

- `APPROVAL_DECISION_POLICIES` — Optional JSON map keyed by target resource (case-sensitive, e.g. `{"records":{"requireNoteOn":["rejected"],"noteMinLength":3}}`). Each policy object is validated with Zod `.strict()` and may contain only `requireNoteOn` (array of `"approved"`, `"rejected"`, `"changes_requested"`) and `noteMinLength` (integer 3–2000). Unknown policy fields are rejected, including the keys `__proto__`, `constructor`, and `prototype`. The resource key `"__proto__"` is also rejected. Leave unset for no policy (existing behavior); malformed JSON or an invalid schema fails API startup (exit code 1).
- `A11Y_BASE_URL` — Base URL for Playwright accessibility tests in `playwright.config.ts` (default: `http://localhost:5190`).
- `A11Y_SKIP_WEBSERVER` — Set to `1` to skip Playwright starting the API/web dev servers in `playwright.config.ts`.
- `A11Y_DEMO_EMAIL` — Login email used by `tests/e2e/a11y.play.ts` (default: `platform.admin@strut.dev`).
- `A11Y_DEMO_PASSWORD` — Login password used by `tests/e2e/a11y.play.ts` (default: `Admin123!`).
- `A11Y_BASELINE` — Set to `1` in `tests/e2e/a11y.play.ts` to log baseline axe counts without failing assertions; throws when `CI` is set.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` — Optional path to a Chromium executable passed to `launchOptions.executablePath` in `playwright.config.ts`.

### Monorepo Commands

```powershell
bun run build:packages   # Build dist/ + .d.ts for all 8 publishable @strut/* packages
bun run check:all        # lint + typecheck + check:hex + check:security + test + mcp:test + build
bun run gen:crud --name invoices --fields "title:string,amountCents:money,status:enum(draft|paid|void),dueDate:date"
bun run gen:crud --remove invoices
```

Live PostgreSQL integration & RLS test suite:

```powershell
RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts
```

## Quick Start: Creating & Upgrading External Client Apps

### 1. Scaffold a new client app

```powershell
bunx create-strut my-client-app --name "Acme Portal" --slug acme-portal
cd my-client-app
bun install
```

Configure `NPM_TOKEN` (GitHub Packages read-only PAT locally, or `GITHUB_TOKEN` in CI) for `bunfig.toml`, then run `bun run dev:api` and `bun run dev:web`.

### 2. Generate a business CRUD module

```powershell
bunx strut gen:crud invoices --fields "title:string,amountCents:money,status:enum(draft|paid|void),dueDate:date"
```

This generates Drizzle schema, Clean Architecture API module, and web page inside the client repo without touching `node_modules/@strut/*`.

### 3. Upgrade `@strut/*` packages (patch / minor)

```powershell
bun update @strut/*
bun run db:generate
bun run db:migrate
bun run db:rls
bun test
```

### 4. Major upgrades & page ejection

```powershell
bunx strut upgrade --dry-run   # Inspect codemods / config changes before applying
bunx strut upgrade             # Apply upgrade checklist & migrations
bunx strut eject page users    # Copy a standard @strut/admin-ui page locally for full customization
```

## 7 Production Batteries (PG-Only Default)

All batteries live behind Clean Architecture ports in `@strut/api/batteries` so client apps run on **a single PostgreSQL database by default**, with Memory adapters for dev/test and optional Redis scale-up:

| Battery                 | Port / Entry                                     | Default Production Adapter                                                                      | Dev / Test                                    | Optional Scale-Up                   |
| :---------------------- | :----------------------------------------------- | :---------------------------------------------------------------------------------------------- | :-------------------------------------------- | :---------------------------------- |
| **Observability**       | `LoggerPort`, `HealthProbe`                      | `createJsonLogger`, `requestIdMiddleware`, DB-checked `/api/health`, `registerGracefulShutdown` | JSON / silent logger                          | OTel / log sink                     |
| **Mailer**              | `MailerPort`                                     | `SmtpMailer` / `ResendMailer` + HTML templates                                                  | `MemoryMailer` (outbox)                       | Postmark / SES                      |
| **Object Storage**      | `StoragePort`                                    | `LocalDiskStorage` / `S3Storage` (S3, R2, MinIO) + presigned URLs                               | `MemoryStorage`                               | CDN + S3/R2                         |
| **Background Queue**    | `QueuePort`                                      | `PgQueue` (`strut_jobs` table, retries, DLQ, cron keys)                                         | `MemoryQueue`                                 | External worker                     |
| **Rate-Limit & Cache**  | `RateLimitStore`, `CachePort`                    | `PgRateLimitStore` & `PgCache` (`strut_rate_limits`, `strut_cache`)                             | `MemoryRateLimitStore`, `MemoryCache`         | `RedisRateLimitStore`, `RedisCache` |
| **Auth Extensions**     | `AuthExtensionsConfig`, `WorkspaceInviteService` | Better Auth social OAuth (`buildSocialProvidersFromEnv`), TOTP MFA, `PgWorkspaceInviteStore`    | Email/password + `MemoryWorkspaceInviteStore` | Enterprise OIDC                     |
| **CI & Playwright E2E** | `templates/client-app`                           | Playwright smoke suite (`bun run e2e`) + CI template                                            | `bun test`                                    | —                                   |

## AI Agent Integration

Strut ships model- and editor-agnostic guidance for Antigravity, Cursor, Claude Code, Codex, and Windsurf:

- **Contract:** [`AGENTS.md`](AGENTS.md) — architecture, native verification commands, hard invariants, and on-demand pointers.
- **Rules:** `.agents/rules/` — focused reference rules for TypeScript/Biome, API security & PG RLS, UI tokens/motion, packaging/upgrades, and MCP/testing.
- **Skills:** `.agents/skills/` — step-by-step runbooks for CRUD modules, batteries, UI components, client apps, releases, and security verification.
- **MCP Server (`strut-mcp`):** resolves tokens and `catalog.json` automatically in both this monorepo and external consumer apps (`node_modules/@strut/ui-web/catalog.json`).

Consumer repo MCP config:

```json
{
  "mcpServers": {
    "strut-mcp": {
      "command": "bunx",
      "args": ["strut-mcp"]
    }
  }
}
```

Monorepo MCP config (see `mcp.config.example.json`):

```json
{
  "mcpServers": {
    "strut-mcp": {
      "command": "bun",
      "args": [
        "run",
        "D:/project/strut-stack-react/packages/mcp-server/src/index.ts"
      ],
      "env": { "STRUT_ROOT": "D:/project/strut-stack-react" }
    }
  }
}
```
