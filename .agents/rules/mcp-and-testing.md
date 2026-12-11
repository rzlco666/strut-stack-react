---

name: mcp-and-testing
description: "Enforces @strut/mcp-server stdio/path-containment invariants, zero fake-green testing standards, and verification gates when editing MCP tools, tests, or shipping any change."
---

# MCP Server Invariants & Testing Standards

## `@strut/mcp-server` Hard Invariants

The local MCP server (`packages/mcp-server/src/**`, binary `strut-mcp`) speaks JSON-RPC over stdio and reads workspace or installed UI files:

- **Zero stdout logging**: Keep `0` `console.log()` calls anywhere in `packages/mcp-server/src/**` (enforced by `check:security` rule `mcp-no-stdout-log`). Write all diagnostics to `console.error()`.
- **Dual-layout path containment**: In `packages/mcp-server/src/paths.ts`, validate every file read in `resolveWhitelistedUiFile` with segment and Windows reserved-name checks plus `realpathSync()` symlink containment (`assertContainedRealpath`, enforced by `mcp-realpath-containment`). Preserve support for both monorepo (`STRUT_ROOT` -> `packages/ui-web`) and consumer (`node_modules/@strut/ui-web`) layouts.
- **Bounded tool inputs**: Attach `.max(...)` bounds to every `z.string()` parameter in `packages/mcp-server/src/tools.ts` (enforced by `mcp-bounded-strings`).
- **Sanitized outputs**: Route file contents and echoed arguments through `sanitizeToolText()` (`packages/mcp-server/src/data.ts`), which strips ANSI/control characters via a `charCodeAt` loop and truncates oversized payloads.

## Zero Fake-Green Testing Standards

- **0 errors AND 0 warnings**: Count a lint, typecheck, build, or test gate as passing only when it exits `0` with zero errors and zero warnings. Report unresolvable external warnings explicitly as `BLOCKED/WARN`, never `PASS`.
- **Complete Postgres parity**: Never ship stubbed/no-op adapters (`{}`, `[]`, `null`) on Drizzle paths; exercise real DB behavior via PGlite (`@strut/api/testing`) or `RUN_PG_TESTS=1`.
- **Intact assertions**: Keep all assertions, strict types, and spec tests active — never skip tests or weaken checks to force a green run.
- **Penetrating authorization tests**: Test service-layer privilege ceilings and ownership (e.g. `GroupsService`, `RbacService`) using an actor that **passes** route middleware (such as a delegated role with `groups:manage` and no `*:*`), asserting `403` on higher-privilege targets **and** `200` on targets within the actor's ceiling.
- **Explicit runtime gaps**: When a live environment path (such as PostgreSQL without credentials) cannot be exercised, report it clearly as unverified at runtime instead of claiming a full pass.

## Mandatory Verification Gates

Re-run every affected gate after the **final** edit:

1. **Full monorepo gate** (`bun run check:all`):
   - `bun run lint`
   - `bun run typecheck`
   - `bun run check:hex`
   - `bun run check:security`
   - `bun test`
   - `bun run mcp:test`
   - `bun run build`
2. **Live PostgreSQL & RLS gate** (required after editing `packages/db/**` or any `*.drizzle.ts` repository):

```sh
bun run db:push
bun run --filter @strut/db db:rls
bun run db:seed
RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts
```
