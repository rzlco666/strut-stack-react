# {{APP_NAME}}

Consumer application (`{{PROJECT_SLUG}}`) built on the **Strut Framework** (`@strut/*`).

## Prerequisites & Setup

1. Export a GitHub Personal Access Token (`read:packages` scope) so Bun can install `@strut/*` from GitHub Packages (configured in `bunfig.toml`):

```bash
export NPM_TOKEN="<github-pat-with-read-packages>"
bun install
```

2. Configure environment variables for database commands:

```bash
export DATABASE_URL="postgres://user:password@localhost:5432/{{PROJECT_SLUG}}"
```

## Development & Verification

```bash
bun run dev:api      # Hono API server on http://localhost:3001
bun run dev:web      # Vite + React 19 dev server on http://localhost:5173
bun run typecheck    # Strict TypeScript check
bun test             # Bun tests in src/__tests__
bun run build        # Production web bundle (vite build)
bun run e2e          # Playwright smoke suite (e2e/smoke.spec.ts)
```

## Database Migrations & PostgreSQL RLS

`src/db/schema.ts` composes `@strut/db/schema` (`CORE_TENANT_TABLES`) with your client module tables in `TENANT_SCOPED_TABLES`. After changing schemas or upgrading `@strut/db`, run:

```bash
bun run db:generate  # Generate SQL migration in ./drizzle
bun run db:migrate   # Apply migrations to DATABASE_URL
bun run db:rls       # Apply ENABLE + FORCE ROW LEVEL SECURITY (use --dry-run to preview)
```

Use versioned migrations in production; do not run `db:push` against production databases.

## Adding Business Modules

Scaffold a full-stack client vertical slice (Drizzle schema, Hono module, React page, and marker wiring):

```bash
bunx strut gen:crud invoices --fields "title:string,amount:money,status:enum(draft|paid)"
bun run db:generate && bun run db:migrate && bun run db:rls
```

Preview with `--dry-run` or remove cleanly with `bunx strut gen:crud invoices --remove`.

## Customizing Admin Pages

Never edit files inside `node_modules/@strut/*`. Override built-in admin pages via `src/web/admin-overrides.ts` or eject a page scaffold into `src/web/pages/`:

```bash
bunx strut eject page users
```

Supported keys: `overview`, `users`, `groups`, `rbac`, `workspaces`, `audit`, `notifications`, `settings`, `profile`, `approvals`, `webhooks`, `analytics`.

## Upgrading Strut Framework

```bash
bun update @strut/*
bun run db:generate
bun run db:migrate
bun run db:rls
bunx strut upgrade
bun run typecheck && bun test && bun run build
```

## AI Assistants & `strut-mcp`

This repository ships with [`AGENTS.md`](AGENTS.md) and [`.agents/skills/client-workflow/SKILL.md`](.agents/skills/client-workflow/SKILL.md) so AI coding agents follow Strut conventions automatically.

To give your IDE/agent live access to `@strut/ui-web` components and `@strut/tokens`, wire the `strut-mcp` stdio server (from `@strut/mcp-server`):

```json
{
  "mcpServers": {
    "strut-mcp": {
      "command": "bunx",
      "args": ["strut-mcp"],
      "env": {
        "STRUT_ROOT": "/absolute/path/to/{{PROJECT_SLUG}}"
      }
    }
  }
}
```

Use `npx` instead of `bunx` if your MCP host prefers Node. `STRUT_ROOT` is optional when launched from the project root.
