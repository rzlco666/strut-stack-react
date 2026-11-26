# Strut Stack

Modular full-stack TypeScript monorepo (Windows-native + Bun `1.4.5`): Vite + React 19 + TanStack Router/Query/Table + Hono Clean Architecture + Drizzle PostgreSQL + Better Auth + `@strut/ui-web` + `strut-mcp`.

## Quick Start (Windows + Bun)

```powershell
bun install
bun run dev
```

- **Web**: `http://localhost:5173` (proxies `/api` to `http://localhost:3001`)
- **API**: `http://localhost:3001`

### Instant Memory Mode (Default)

Runs out of the box with `USE_MEMORY_REPO=true` (no PostgreSQL required):

- **Admin**: `admin@strut.dev` / `Admin123!` (`*:*`)
- **Member**: `member@strut.dev` / `Member123!`

### PostgreSQL Mode

Set `USE_MEMORY_REPO=false`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`, then push & seed:

```powershell
bun run db:push
bun run db:seed
```

## Commands

- `bun run dev` — Start API & Web dev servers
- `bun run build` — Production build (`@strut/web` + packages)
- `bun run lint` — Biome check (0 errors, 0 warnings)
- `bun run typecheck` — TypeScript check across all 7 packages
- `bun run test` — Run all Bun unit/integration tests
- `bun run check:hex` — Enforce 0 hardcoded hex colors in UI/Web
- `bun run mcp:test` — Stdio JSON-RPC smoke test for `strut-mcp`

## Full-Stack CRUD Generator (`gen:crud`)

```powershell
bun run gen:crud --name invoices --fields "title:string,amountCents:money,status:enum(draft|paid|void),dueDate:date"
bun run gen:crud --name assets --fields "name:string,qty:number,active:boolean" --dry-run
bun run gen:crud --remove invoices
```

## Antigravity Windows MCP (`strut-mcp`)

See `mcp.config.example.json`:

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
