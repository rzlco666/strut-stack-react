# 06 — Anti-Bloat, Dependency Hygiene & Config

**Skor Anti-Bloat: 6/10** — Zero kebocoran server ke bundle web & MCP bersih; terhambat P1 barrel `@strut/core` menarik React Query + React ke server, serta beberapa P2 bundle & config.

## Temuan P1–P3

- **[P1 HIGH] B1 — Barrel `@strut/core` menarik `@tanstack/react-query` & `react` ke runtime server `@strut/api`**
  - **Location:** `packages/core/src/index.ts:3-4`, `packages/core/package.json:7-18`, `packages/api/src/lib/auth-middleware.ts:1`
  - **Category:** Dependency Hygiene / Barrel
  - **Root Cause & Impact:** Import `import { hasPermission } from "@strut/core"` di API mengevaluasi `hooks/queries.ts` & `hooks/mutations.ts` (`react` hanya di `devDependencies` `@strut/core`), berisiko gagal saat `--production` install dan menyeret 19 error `queries.ts` ke typecheck `@strut/db`.
  - **Exact Fix:** Pisahkan subpath export `"./hooks"` di `packages/core/package.json` + jadikan `react` & `@tanstack/react-query` optional `peerDependencies`.

- **[P2 MEDIUM] B2 — `MotionProvider` + `vite.config.ts` mengalahkan `LazyMotion` (246.31 kB eager)**
  - **Location:** `packages/ui-web/src/foundation/MotionProvider.tsx:2,5-6`, `apps/web/vite.config.ts:49-54`
  - **Root Cause & Impact:** Static+dynamic import pada `"motion/react"` plus grouping `node_modules/motion` di `manualChunks` memaksa `vendor-motion` (**246.31 kB**, gzip 86.72 kB) di-`modulepreload` pada setiap halaman. `vite.config.ts:51` juga mengecek `framer-motion` yang tidak terpasang.
  - **Exact Fix:** Pisahkan loader `domAnimation` ke modul terpisah (`motion/react-m` / feature chunk) dan hapus rule `framer-motion`.

- **[P2 MEDIUM] B3 — `LazyCommandPalette` dynamic-import barrel `@strut/ui-web` (menarik 30 chunk)**
  - **Location:** `apps/web/src/components/common/LazyCommandPalette.tsx:4-6`, `packages/ui-web/package.json:7-10`, `apps/web/src/components/layout/DashboardShell.tsx:23,453`
  - **Root Cause & Impact:** Karena `@strut/ui-web` hanya mengekspor `"."`, `import("@strut/ui-web")` menarik barrel chunk (`src-CxK2b5gp.js`) beserta 30 chunk (`DataTable` 60 kB, `FileTree` 56 kB, dll).
  - **Exact Fix:** Tambah subpath exports (`"./command-palette"`, `"./data-table"`) di `@strut/ui-web`.

- **[P2 MEDIUM] B4 — `LandingPage` di-import eager di `router.tsx` (entry `index.js` 286.48 kB)**
  - **Location:** `apps/web/src/router.tsx:19,40-44`
  - **Exact Fix:** Gunakan `lazyRouteComponent(() => import("./pages/LandingPage"), "LandingPage")`.

- **[P2 MEDIUM] B5 — 3 unused deps, 3 type-only deps di `dependencies`, & `date-fns` bisa diganti `Intl`**
  - **Location:** `apps/web/package.json:15,18,24,26,27,31,40`, `packages/ui-web/package.json:17` (`DateRangePicker.tsx`, `DatePicker.tsx`)
  - **Exact Fix:** Hapus `@fontsource-variable/inter`, `date-fns`, `zod`, dan duplikat `typescript` dari `apps/web`; pindahkan `@strut/api`, `@tanstack/react-table` (dan `hono` jika belum pakai `hc` runtime) ke `devDependencies`; ganti `date-fns` di `ui-web` dengan helper `Date` + `Intl.DateTimeFormat`.

- **[P2 MEDIUM] B6 — 3 file landing mati (240 baris) & dead exports (`knip`)**
  - **Location:** `apps/web/src/components/landing/{GeneratorShowcase,RbacShowcase,WorkspaceShowcase}.tsx`; `packages/tokens/src/{colors,typography}.ts`
  - **Exact Fix:** Hapus 3 file landing mati dan token tak terpakai (`accentPalettes`, `STORAGE_KEYS`, `typography`), serta hapus `export` internal tak terpakai (`StrutApiError`, `toQueryString`, `apiRequest`, `resolveMemoryUser`, dll).

- **[P2 MEDIUM] B7 — Celah config (`tsconfig.base.json`, `apps/web/tsconfig.json`, `turbo.json`, `biome.json`)**
  - **Location:** `tsconfig.base.json:2-15`, `apps/web/tsconfig.json:5`, `turbo.json:5-8`, `biome.json:12-17`
  - **Exact Fix:** Tambah 4 flag Q15, hapus `"bun"` dari `apps/web/tsconfig.json`, tambah `"env": ["VITE_API_URL"]` di `turbo.json`, dan aktifkan rule Q16 di `biome.json`.

## Pengukuran Trial & Config Diff

| Trial                                                                            | Hasil                                                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `tsc` `noImplicitOverride` / `noFallthroughCasesInSwitch` / `noImplicitReturns`  | **0 / 0 / 0** error di seluruh 8 package                                       |
| `tsc` `exactOptionalPropertyTypes`                                               | **291** error (`web` 217, `api` 28, `core` 19, `db` 19, `ui-web` 8, lainnya 0) |
| Biome v2.6.9 (`noExplicitAny`, `noNonNullAssertion`, `useExhaustiveSwitchCases`) | **0 / 0 / 0** pelanggaran; `noFloatingPromises` (report-only) = **37**         |

```json
// biome.json (rules) — terverifikasi terhadap schema Biome 2.6.9
"rules": {
  "preset": "recommended",
  "suspicious": { "noExplicitAny": "error" },
  "style": { "noNonNullAssertion": "error" },
  "nursery": { "useExhaustiveSwitchCases": "error" }
}
```
```json
// turbo.json (tasks.build & typecheck)
"build": { "dependsOn": ["^build"], "env": ["VITE_API_URL"], "outputs": ["dist/**"] },
"typecheck": { "dependsOn": ["^typecheck"], "outputs": [] }
```

## Done Well

- Zero kebocoran kode server ke bundle client (`import type` dari `@strut/api/rpc` dan `"better-auth/react"`).
- `packages/mcp-server` bersih (0 `console.log`), `sideEffects: false` akurat, dan 0 bloat `lodash`/`uuid`.
