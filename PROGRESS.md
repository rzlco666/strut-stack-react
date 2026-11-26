# Strut Stack — Progress Tracker

## Milestone 1: Foundation, Core, Database, API & Design System

- [x] Phase 0: Workspace & Tooling Bootstrap (PASS: `bun install`, `biome check .` exit 0)
- [x] Phase 1: Design Tokens & Theme Engine (`@strut/tokens`) (PASS: `typecheck` & `biome check .` exit 0)
- [x] Phase 2: Core Contracts + i18n (`@strut/core`), DB Schema & Seed (`@strut/db`), Clean Architecture API (`@strut/api`) (PASS: 13/13 API+Core tests, Drizzle parity, live API 200, `typecheck` exit 0)
- [x] Phase 3: Apple-Grade Private UI Design System (`@strut/ui-web`) (PASS: 21/21 `bun test`, `typecheck`, `lint` 0 warnings, `check:hex` exit 0)

## Milestone 2: Web SPA (`@strut/web`)

- [x] Phase 4: Landing, Login, Dashboard Shell, 8 Modules UI, Design System Playground, Bundle Audit (PASS: `lint` 0 warnings, `typecheck` 6/6, `check:hex` 0, `bun test` 21/21, `vite build` entry chunk `26.51 KB gzip`, live API+Web 200)

## Milestone 3: Generator, MCP & Docs

- [x] Phase 5: Full-Stack CRUD Generator CLI (PASS: real-gen `invoices` + `--remove invoices` clean, `typecheck` 6/6, `lint` 0 warnings, `check:hex` 0, `bun test` 27/27)
- [x] Phase 6: `@strut/mcp-server` (`strut-mcp`) & Anti-Drift Verification (PASS: `bun run mcp:test` 6 tools + stdio clean + traversal blocked, `@strut/mcp-server` typecheck exit 0)
- [x] Phase 7: `AGENTS.md`, `docs/MOBILE_EXPANSION.md`, `README.md`, Final Audit (PASS: `lint` 0 warnings, `typecheck` 7/7 + `scripts/`, `check:hex` 0, `bun test` 28/28, `vite build` entry `26.61 kB` gzip, `mcp:test` PASS, live Memory + PostgreSQL `db:push`/`db:seed`/Better Auth/Drizzle PG CRUD+RBAC 200)
