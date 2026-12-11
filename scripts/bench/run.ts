import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { reportBundle } from "./bundle-report";
import { countLoc } from "./loc";

const ROOT = join(import.meta.dir, "../..");
const OUT_DIR = join(ROOT, "docs/benchmarks");

async function collectApiBench(): Promise<{
  apiSection: string;
  apiPerfDeltaRows: string;
}> {
  let apiSection =
    "_Set `RUN_PG_TESTS=1` and `DATABASE_URL`, then `bun run bench:baseline`._";
  let apiPerfDeltaRows = "";
  if (!(process.env.RUN_PG_TESTS === "1" && process.env.DATABASE_URL)) {
    return { apiSection, apiPerfDeltaRows };
  }
  try {
    const { benchApiRoundTrips } = await import("./api-bench");
    const api = await benchApiRoundTrips();
    apiSection = api.skipped
      ? `_Skipped: ${api.reason ?? "unknown"}_`
      : [
          `| GET /api/me (cold auth) | ${api.meColdRoundTrips} pool queries | ${api.meColdMs.toFixed(1)} ms |`,
          `| GET /api/me (cached auth) | ${api.meWarmRoundTrips} pool queries | ${api.meWarmMs.toFixed(1)} ms |`,
          `| GET /api/notifications (list + unread) | ${api.notificationsRoundTrips} pool queries | ${api.notificationsMs.toFixed(1)} ms |`,
          `| GET /api/analytics/overview | ${api.analyticsRoundTrips} pool queries | ${api.analyticsMs.toFixed(1)} ms |`,
          `| GET /api/workspaces (usage UNION) | ${api.workspacesRoundTrips} pool queries | ${api.workspacesMs.toFixed(1)} ms |`,
          `| GET /api/users (hydrate UNION) | ${api.usersRoundTrips} pool queries | ${api.usersMs.toFixed(1)} ms |`,
          `| GET /api/records (per-repo tx) | ${api.listRoundTrips} pool queries | ${api.listMs.toFixed(1)} ms |`,
          `| PATCH /api/records/:id (per-repo tx) | ${api.patchRoundTrips} pool queries | ${api.patchMs.toFixed(1)} ms |`,
          `| GET /api/records (request tenant tx) | ${api.requestTx.listRoundTrips} pool queries | ${api.requestTx.listMs.toFixed(1)} ms |`,
          `| PATCH /api/records/:id (request tenant tx) | ${api.requestTx.patchRoundTrips} pool queries | ${api.requestTx.patchMs.toFixed(1)} ms |`,
        ].join("\n");
    if (!api.skipped && api.requestTx.listMs > 0) {
      const listSpeedup = api.listMs / api.requestTx.listMs;
      const meSpeedup = api.meWarmMs > 0 ? api.meColdMs / api.meWarmMs : 1;
      apiPerfDeltaRows = [
        `| GET /api/records list wall (live PG) | ${api.listMs.toFixed(1)} ms (test \`NODE_ENV\`, per-route tx) | ${api.requestTx.listMs.toFixed(1)} ms (\`requestTenantTransaction\`) | **~${listSpeedup.toFixed(1)}×** |`,
        `| GET /api/me wall (live PG) | ${api.meColdMs.toFixed(1)} ms (cold hydrate) | ${api.meWarmMs.toFixed(1)} ms (auth LRU warm) | **~${meSpeedup.toFixed(1)}×** |`,
      ].join("\n");
    }
  } catch (e) {
    apiSection = `_API bench error: ${e instanceof Error ? e.message : String(e)}_`;
  }
  return { apiSection, apiPerfDeltaRows };
}

async function main() {
  const { byPackage, scopes, shipCore, total } = countLoc();
  const locBaseline = 60878;
  const locTarget = Math.floor(locBaseline / 2);
  const locRemaining = total - locTarget;
  const locPct = (((locBaseline - total) / locBaseline) * 100).toFixed(1);
  const locLines = [...byPackage.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `| ${k} | ${v} |`)
    .join("\n");
  const locScopeLines = [...scopes.entries()]
    .map(([k, v]) => `| \`${k}\` | ${v} |`)
    .join("\n");
  /** Overhaul ship-core minus pluggable batteries + non-API package unit tests (ledger v2). */
  const locBaselineShipCore = 50_053 - 2_526 - 1_403;
  const shipCoreTarget = Math.floor(locBaselineShipCore / 2);
  const shipCoreRemaining = shipCore - shipCoreTarget;
  const shipCorePct = (
    ((locBaselineShipCore - shipCore) / locBaselineShipCore) *
    100
  ).toFixed(1);

  const bundle = reportBundle();
  const bundleSection = bundle.distExists
    ? bundle.assets
        .slice(0, 15)
        .map((a) => `| ${a.name} | ${a.rawBytes} | ${a.gzipBytes} |`)
        .join("\n")
    : "_Run `bun run build` to populate bundle metrics._";

  let seedSection =
    "_Set `BENCH_SEED=1` to record PGlite migrate + `seedStrutDatabase` wall time._";
  if (process.env.BENCH_SEED === "1") {
    const { benchSeedDatabaseMs } = await import(
      "../../packages/db/src/bench-seed"
    );
    const seed = await benchSeedDatabaseMs();
    seedSection = `| PGlite migrate + reference seed | ${seed.ms.toFixed(0)} ms | exit 0 |`;
  }

  let testSection =
    "_Set `BENCH_TESTS=1` to record `packages/api` __tests__ wall time (runs the full suite)._";
  let apiTestWallAfter = "— (set `BENCH_TESTS=1`)";
  if (process.env.BENCH_TESTS === "1") {
    const { benchApiTestSuiteMs } = await import("./test-suite");
    const t = benchApiTestSuiteMs();
    const secs = (t.ms / 1000).toFixed(1);
    apiTestWallAfter = `${secs} s`;
    testSection = `| packages/api \`__tests__\` | ${secs} s | exit ${t.exitCode} |`;
  }

  const { apiSection, apiPerfDeltaRows } = await collectApiBench();

  const appTs = join(ROOT, "packages/api/src/app.ts");
  const appLines = readFileSync(appTs, "utf8").split("\n").length;
  const indexJs = bundle.assets.find(
    (a) => a.name.startsWith("index-") && a.name.endsWith(".js"),
  );
  const indexGzipKb = indexJs
    ? `${(indexJs.gzipBytes / 1024).toFixed(1)} KB`
    : "n/a (run build)";

  let bundleWorkbenchRow = "";
  const controlsChunk = bundle.assets.find((a) =>
    a.name.startsWith("ControlsShowcase-"),
  );
  const midChunk = bundle.assets.find((a) =>
    a.name.startsWith("WorkbenchMidShowcases-"),
  );
  if (controlsChunk && midChunk) {
    const saved = 7081 - controlsChunk.gzipBytes;
    const lazyParts = [`${midChunk.gzipBytes} B mid (patterns + aux)`];
    bundleWorkbenchRow = `| DS \`ControlsShowcase\` gzip (first paint) | ~7081 B monolithic | ${controlsChunk.gzipBytes} B (+ ${lazyParts}) | **−${saved} B** on initial workbench chunk |`;
  }

  const md = `# Strut benchmarks baseline

Generated: ${new Date().toISOString()}

## LOC delta (overhaul)

| Item                       | Before     | After          | Δ                                                       |
| -------------------------- | ---------- | -------------- | ------------------------------------------------------- |
| \`packages/api/src/app.ts\`  | ~344 lines | ${appLines} lines | **−${344 - appLines}** (delegates to \`createStrutApp\`)                |
| Repo total (this snapshot) | 60 878     | ${total}       | **${total - 60878}** (~${(((60878 - total) / 60878) * 100).toFixed(1)}%; ~50% needs explicit catalog/reference-app/test scope) |
| Web \`index\` chunk gzip     | ~237 KB    | ${indexGzipKb} | vendor-ui/core/icons/motion manualChunks (\`apps/web/vite.config.ts\`) |
${bundleWorkbenchRow}
| Dead code removed (sample) | —          | —              | 12× \`*.memory.ts\`, memory/auth helpers, Drizzle-only gen-crud |
| DB list/overview hot paths | multi-query | COUNT OVER + scoped workspace usage + analytics single-scan | notifications unread subquery; see git history |
| API \`__tests__\` wall (\`BENCH_TESTS=1\`) | ~89.5 s (pre-\`bindPgliteApp\`) | ${apiTestWallAfter} | 4 files; PGlite \`templateCache\` in \`createTestApp\` |
| Records PATCH DB round-trips | 2× \`withTenantDb\` (find + update) | 1× single tenant tx | \`repo.update\` returns \`{ before, after }\` |
| Approval decide + record apply | 3× tenant tx (approval, record, decide) | 2× (approval load + atomic decide) | stale \`payloadBefore\` check inside decide tx |
| Tenant \`maintenanceMode\` | UI / public settings only | 503 \`MAINTENANCE_MODE\` on protected routes | \`settings:manage\` + platform admin bypass |
| Maintenance member routes | GET \`/api/records\` only in PGlite | PATCH \`/api/settings\` also 503 | \`MAINTENANCE_MEMBER_BLOCKED_CALLS\` + \`apiExpectMaintenanceBlocksSeedMember\` on live PG |
| \`withTenantDb\` nested (same tenant) | new transaction per call | ALS reuses outer \`tx\` | \`withSystemDb\` role-flip when nested in tenant tx |
| Protected API request | N× \`BEGIN\` per repo call | 1× \`tenantTransactionMiddleware\` (prod + PGlite \`createAppForDb\`) | switch/reset-password exempt; no parallel \`tx\` / pool bypass in handlers |
| \`@strut/core\` exports | root only | \`./schemas\` subpath (~7 KB ESM) | server-only schema imports |
| Auth resolver file hygiene | 361-line \`auth-middleware.ts\` | \`resolveDbUser\` + \`auth-hydrate.ts\` + \`workspace-security-policy.ts\` | **−4** lib files (hydrate merge, SSRF pin, session TTL fold) |
| API tenant/env lib | \`tenant-quota\` + \`dev-bootstrap\` | \`tenant-write.ts\` (shared quota assert) + \`env.ts\` | **−2** files; drizzle imports one module |
| API auth/error lib | monolithic auth middleware | \`auth-better.ts\` (BA factory) + \`auth-password-gate.ts\` (POST policy) + \`respond.ts\` | AGENTS &lt;150 LOC/file; no import cycle |
| Auth hydrate layout | \`auth-hydrate-*\` (3 files) + 264-line hydrate | \`auth-hydrate.ts\` (~120) + \`buildAuthContextUserFromAccess\` in \`auth-workspace-access\` | AGENTS file hygiene |
| ui-web pro files | \`KpiCard\` + \`DiffViewer\` | folded into \`EnterpriseLayout\` + \`PropertyList\` | **−2** pro TSX; catalog paths updated |
| ui-web root barrel | \`inputs/*\`, \`motion/*\` on \`index.ts\` | under \`showcase/\` + \`@strut/ui-web/showcase\`; \`KeyValueList\` → \`PropertyList\` | slimmer root ESM (~152 KB); ship-core ↓ |
| ui-web enterprise chrome | \`Charts\`, \`Timeline\`, \`SplitWorkspace\`, \`PropertyList\` on root | \`showcase/pro/*\`; reference admin imports \`@strut/ui-web/showcase\` | further ship-core ↓ |
| Workspace password + session TTL | Stored in \`app_settings\` only | Enforced on sign-up, create/reset, profile, BA change/reset-password; session TTL from min across memberships | \`workspace-security-policy.ts\` |
| Settings \`sessionTtlHours\` clamp | N× SELECT min TTL + N× UPDATE \`session\` | one CTE UPDATE (scope members → min TTL → clamp \`expires_at\`) | PGlite regression; sign-in still uses single-user min query |
| BA \`change-password\` min length | 2× \`withSystemDb\` (session ws id → settings) | 1× join \`session\` ⋈ \`app_settings\` | \`loadSessionWorkspaceMinPasswordLength\` |
| Auth LRU cache | embedded in \`tenant-context.ts\` (188 LOC) | \`auth-user-cache.ts\` + slimmer tenant middleware | AGENTS &lt;150 LOC/file on tenant ALS path |
| Auth hydrate layout | monolithic \`auth-hydrate.ts\` (~377 LOC) | \`auth-workspace-access\` + \`auth-hydrate-roles\` (roles + group perms) + \`auth-hydrate-authz\` + \`auth-hydrate\` | each module ≤150 LOC |
| Records list window agg | manual empty-page branch in \`records.drizzle.ts\` | shared \`resolveListWindowAgg\` | one fallback on empty pages; matches users/audit helpers |
| Records seq allocation | duplicate \`recordNextSeq\` updates on create/import | shared \`allocateRecordSeqs\` in \`records.drizzle.ts\` | one workspace bump path (approval seq stays local — shared helper net +LOC) |
| PGlite record seq test | extra \`withTestApp\` harness per case | reuse suite \`testApp()\` | fewer PGlite app cycles on \`BENCH_TESTS\` wall |
| Sign-up eligible WHERE | dead \`?? sql\\\`false\\\`\` on \`and(...)\` | plain \`and(...)\` return | net ship-core ↓ |
| Records bulk setStatus | duplicate PGlite + live PG cases | \`BULK_SERVICE_VALIDATION_CALLS\` in write-validation | same guard via \`apiExpectStandardWriteValidation\` |
| Records bulk setStatus | service + optional Zod \`status\` | \`BulkRecordActionInputSchema\` discriminated union | route validator only; no \`?? active\` fallback in repo |
| Record 404 domain | \`RECORD_NOT_FOUND\` + duplicate \`findById\` | \`NOT_FOUND\` only; \`addComment\` reuses \`findById\` | one error code + fewer service lines |
| GET record comments | \`[]\` for missing record id | repo id probe + \`null\` → 404 | one tx; no full \`findById\` row load |
| Records bulk delete RBAC | route \`records:update\` only | service \`records:delete\` gate | member bulk delete → 403; archive still 200 |
| Write-validation harness | comments + bulk CSRF untested | empty POST on comments; \`CSRF_MUTATION_CALLS\` POST/PATCH/PUT/DELETE | shared PGlite + live PG e2e |
| Record comment exists | \`findById\` + insert | \`recordExistsOnTx\` + repo \`null\` | id probe only on list/add comment |
| Approval stale payload check | \`recordMatchesPayloadBefore\` exported from records drizzle | local helper in \`approvals.drizzle.ts\` | records infra surface ↓; same maker-checker behavior |
| Write-validation noop PATCH | hand-rolled \`for\` loop | \`apiExpectCalls\` | shared HTTP harness |
| Write-validation invalid GET lists | \`apiExpectInvalidQueries\` helper | \`apiExpectCalls\` in standard bundle | removed \`@strut/api/testing\` export |
| Write-validation empty POST + nav | per-body \`for\` loops | \`apiExpectCalls\` (records POST fieldErrors kept) | PGlite + live PG e2e |
| Write-validation path tables | inline constants in \`write-validation.ts\` | \`write-validation-paths.ts\` + \`write-validation-like.ts\` + harness (≤150 LOC) | \`apiExpectCalls\` headers + \`expectErrorCode\`; CSRF pre-expanded |
| Saved view DELETE | single happy path only | **404** on missing / already-deleted id; empty POST \`/api/records/views\` | PGlite + standard write-validation |
| Records bulk delete/update WHERE | duplicate \`workspace_id\` + \`inArray(ids)\` | shared \`recordsByIdsWhere\` | net ship-core ↓ |
| CSRF saved views | POST \`/api/records/views\` only | also **DELETE** on probe path | cross-site blocked before 404 |
| CSRF record import | \`POST /api/records/import\` uncovered | standard \`CSRF_BLOCKED_CALLS\` | cross-site blocked before import |
| List window total | \`resolveWindowMetric\` + \`mapPaginatedWindowRows\` | \`mapPaginatedWindowRows\` → \`resolveListWindowAgg\` only | net ship-core ↓ |
| Tenant read repos | repeated \`dbTry(() => withTenantDb(...))\` | \`tenantDbRead\` across drizzle repos (quota writes keep \`runTenantWrite\`) | net ship-core ↓ |
| Notifications mutations | \`dbTry(async () => await withTenantDb(...))\` | \`tenantDbRead\`; list scope \`all\` keeps \`withSystemDb\` | void port types preserved |
| System-scoped repos | \`dbTry(() => withSystemDb(...))\` | \`systemDbRead\` in \`tenant-write.ts\` | profile, users global, workspaces, notifications \`all\` |
| Unique conflict writes | \`dbTry(() => withTenantDb(...), msg)\` | \`tenantDbRead(..., msg)\` | groups create/update, rbac createRole, users update |
| Auth hydrate SQL | \`dbTry(async () => withSystemDb(...))\` | \`systemDbRead\` in \`resolveDbUser\` | same nested \`Result\` flatten |
| CSRF notifications | read/snooze only in empty POST | **POST** read, read-all, **DELETE** clear-read | standard \`CSRF_BLOCKED_CALLS\` |
| Notifications list \`page\` | \`page=0\` edge | **400** in invalid list paths | \`listPageQuery\` |
| Audit append scope | async \`dbTry\` wrapper | \`dbTry(() => withTenantScope(...))\` | single call site; no extra helper export |
| CSRF admin mutations | records/nav only | groups, users, webhooks, webhook test, group PATCH | broader cross-site coverage |
| CSRF settings & profile | records/nav/groups only | PATCH \`/api/settings\`, \`/api/profile\`; PUT personal nav; POST workspace switch | standard \`CSRF_MUTATION_CALLS\` |
| Notifications list (tenant) | list SELECT + unread COUNT | unread scalar subquery on page SELECT (skip 2nd COUNT when page non-empty) | PGlite list regressions |
| CSRF API keys | create POST in empty POST bundle | DELETE \`/api/settings/api-keys/:id\` cross-site blocked | standard \`CSRF_MUTATION_CALLS\` |
| CSRF profile sessions | profile PATCH only | DELETE \`/api/profile/sessions\` + \`:id\` cross-site blocked | standard \`CSRF_MUTATION_CALLS\` |
| CSRF destructive DELETE | records/views only | groups, users, webhooks probe paths; DELETE nav workspace/personal | standard \`CSRF_MUTATION_CALLS\` |
| CSRF RBAC role delete | settings/profile/sessions only | DELETE \`/api/rbac/roles/:id\` cross-site blocked | standard \`CSRF_MUTATION_CALLS\` |
| CSRF RBAC permissions PUT | role DELETE only | PUT \`/api/rbac/roles/:id/permissions\` cross-site blocked | standard \`CSRF_MUTATION_CALLS\` |
| CSRF RBAC mutations | DELETE + permissions PUT only | POST roles/simulate/clone + PATCH role | full \`rbac.routes\` write surface |
| Records / settings admin paint | sheets + kanban + API keys eager in page chunk | \`lazy()\` + \`Suspense\` on open/tab | smaller first-paint \`RecordsPage\` / \`SettingsPage\` graphs |
| Admin page widgets | detail/form sheets eager on every route | \`lazy()\` on users/audit/groups/rbac widgets | route-level async chunks |
| CSRF workspace & users bulk | RBAC-only write coverage | POST workspaces, PATCH workspace probe, bulk-status, webhooks PATCH, settings API keys POST, profile password | standard \`CSRF_MUTATION_CALLS\` |
| CSRF approvals & notifications | records/users nav only | POST decide, notification snooze, PATCH notification-prefs | standard \`CSRF_MUTATION_CALLS\` |
| Workspaces list usage | 4× \`GROUP BY\` per list | 1× \`UNION ALL\` aggregate query | fewer statements on \`GET /api/workspaces\` |
| CSRF middleware | e2e matrix only | \`createCsrfOriginGuard\` unit test in \`api-lib.test.ts\` | cross-site / origin / no-cookie without HTTP matrix cost |
| CSRF e2e matrix | ~52 probes per write-validation run | 12 representative \`/api/*\` mutations + origin probe | global guard on \`createStrutApp\`; faster \`BENCH_TESTS\` wall |
| \`withTestApp\` harness | 2× \`createStrutApp\` per isolated run | 1× via \`buildTestApp\` | drops discarded app from \`createTestApp()\` |
| Users list hydrate | roles SELECT + groups SELECT | 1× \`UNION ALL\` rel query | \`GET /api/users\` list page |
| Group \`findById\` rels | members SELECT + roles SELECT | 1× \`UNION ALL\` rel query | \`GET /api/groups\` detail paths |
| Dashboard shell chrome | \`StatusIsland\` (motion) eager in shell | lazy \`StatusIsland\` + optional \`vendor-ui-chrome\` chunk | role preview only; \`NotchToolbar\` stays on \`vendor-ui\` |
| \`StatusIsland\` bundle | on \`@strut/ui-web\` root barrel | \`@strut/ui-web/status-island\` subpath + MCP \`importFrom\` | login + role preview off main \`vendor-ui\` graph |
| \`StatusIsland\` root ESM | value export on \`index.ts\` | types only on root; runtime via \`status-island\` | slimmer \`@strut/ui-web\` dist entry |
| CSRF users/groups/webhooks | PATCH group only | PUT members/roles, PATCH user, PUT roles/groups, reset-password, rotate-secret | assignment + secret rotation surface |
| Audit timeline view | \`Timeline\` on showcase in first paint | lazy \`@strut/ui-web/showcase\` \`Timeline\` on tab | smaller default \`AuditPage\` graph |
| Analytics overview side metrics | 2× COUNT (approvals + webhooks) | 1× scalar SELECT (3 subqueries) | one fewer statement in tenant tx |
| CSRF harness wall time | \`sec-fetch-site\` + \`origin\` on every mutation | \`sec-fetch-site\` matrix + one \`origin\` probe on POST \`/api/records\` | ~½ CSRF HTTP vs dual-header matrix |
| Notifications empty inbox | empty page + COUNT fallback + unread COUNT | one scalar SELECT (total + unread) | PGlite + unread regression |
| Audit list \`page\` | — | \`page=0\` **400** in invalid list paths | \`listPageQuery\` |
| Records list \`page\` | \`page=0\` coercion edge | **400** in standard invalid list paths | strict \`listPageQuery\` |
| Records list infra | list/facet/sort inlined in \`records.drizzle.ts\` (~500 LOC) | \`fetchRecordsListPage\` in \`records-list.drizzle.ts\` + \`toRecordDto\` callback | no extra tx file (ship-core ledger) |
| Zod 400 JSON (\`respond.ts\`) | duplicated in \`validate\` + \`handleApiError\` | \`validationErrorBody\` helper | **149** LOC file (AGENTS hygiene) |
| \`resolveErrorMessage\` NOT_FOUND | generic i18n “Resource not found” | surface API \`message\` for \`NOT_FOUND\` | “Record not found” after \`RECORD_NOT_FOUND\` removal |
| PGlite HTTP harness | per-route tenant tx in tests | \`createAppForDb\` + \`withTestApp\` default \`requestTenantTransaction: true\` | sequential service DB + \`withSystemDb\` in profile drizzle |
| Auth workspace membership SELECT | all \`workspaces\` columns | 8 columns (\`auth-workspace-access\`) | smaller hydrate payload on \`/api/me\` |
| Auth LRU on \`/api/me\` | warm re-ran full hydrate SQL | \`resolveDbUser\` joins \`authzVersion\` + early peek (platform admin only) | warm ~5.8 ms; members re-hydrate membership |
| Workspace switch JSON | whitespace \`workspaceId\` → 403 | \`SwitchWorkspaceInputSchema\` \`.trim().min(1)\` | aligns with \`resolveScopedWorkspaceId\` |
| Records list query \`workspaceId\` | client query param (ignored) | removed; tenant session only | \`records-search.ts\` → \`RecordsQuerySchema\` |
| Records facet WHERE builder | manual \`conds\` + \`and()\` | \`composeWhere\` (shared with workspaces) | \`records.drizzle.ts\` list/facet paths |
| Void mutation JSON bodies | mixed \`{ ok: true }\` / wrong shapes | \`respondVoidResult\` → \`{ success: true }\` | webhooks, nav, settings API keys, profile sessions |
| GET list query enums | invalid filters ignored (\`.catch\`) | **400** \`VALIDATION_ERROR\` | users, audit, notifications, analytics \`range\`, records CSV enums |
| List \`page\` / \`pageSize\` | silent \`.catch\` defaults | **400** strict coercion | users, audit, notifications; records 10/15/25/50 |
| Records \`sort\` query | all-invalid sorts fell back | **400** when every token off allowlist | partial allowlist still strips invalid tokens |
| Core list coercion | per-schema \`parseSort\` / gen-crud copies | \`sortQuery\` + \`query-coercion\` imports in \`gen:crud\` | \`RecordsQuerySchema\` + generated CRUD schemas |
| PGlite suite harness | \`suites/suite-host.ts\` + manual \`installSuiteHost\` | \`bindPgliteApp\` wires \`testApp\` / \`testDb\` | deleted \`suite-host.ts\` |
| PGlite HTTP suites | 3× \`admin/enterprise/multitenancy.suite.ts\` | single \`pglite.suites.ts\` import | dropped duplicate import blocks |
| MCP UI discovery | root-only import hints | \`importFrom\` on \`search_ui\` + \`get_ui_code\` | subpath-aware split exports |
| Reference admin routes | one \`reference-admin.ts\` barrel (~94 KB gzip) | per-page \`@strut/admin-ui/pages/*\` lazy imports | route-level code splitting on first admin paint |
| Design system route chunk | eager showcase imports in \`DesignSystemPage\` | lazy \`ComponentsWorkbench\` + \`Suspense\` | smaller \`DesignSystemPage-*.js\` gzip (~8 KB vs ~17 KB) |
| DS workbench mid chunk | inputs/motion/nav in first paint | \`WorkbenchMidShowcases\` lazy bundle | first-paint \`ControlsShowcase\` ~1.4 KB gzip |
| Navigation studio chunk | eager on \`SettingsPage\` + dialog | lazy \`NavigationStudio\` until tab/dialog open | defers ~8.5 KB gzip studio graph |
| Theme customizer bundle | in \`vendor-ui\` with shell | \`@strut/ui-web/theme-customizer\` subpath + lazy \`CustomizerDrawer\` | defers ~400-line panel until drawer opens |
| Data-table root barrel | pagination, facets, CSV on main export | \`@strut/ui-web/data-table\` entry (\`entry.ts\`) | trims default \`vendor-ui\` graph |
| CommandPalette root barrel | eager in \`DashboardShell\` | \`LazyCommandPalette\` + \`@strut/ui-web/command-palette\` | types-only on root barrel |
| ui-web showcase barrel | AI/editorial/SaaS/surfaces/telemetry on root \`index.ts\` | \`@strut/ui-web/showcase\` entry + slim root barrel (~50 KB ESM) | prod apps skip DS-only graph; MCP \`importFrom\` by catalog path |
| ui-web showcase pro tier | \`ActionBar\`, \`CodeBlock\`, specimens, \`OpticalLens\`, etc. on root | same \`@strut/ui-web/showcase\` entry (~168 KB root ESM) | MCP matches \`src/pro/(ActionBar|…|SpecimenCard).tsx\` |
| DS workbench files | \`WorkbenchMidShowcases\` + \`WorkbenchAuxShowcases\` | single lazy \`WorkbenchShowcases.tsx\` | **−14** net TSX; one import surface for lazy chunk |
| ui-web editorial + API write-validation | 2 editorial + 3 testing modules | \`editorial.tsx\` + \`write-validation.ts\` | **−4** files; shared contracts inlined |
| ui-web showcase domains | 20 showcase component files | 5 modules (\`ai-blocks\`, \`editorial\`, \`saas\`, \`surfaces\`, \`telemetry\`) | **−14** files; slimmer \`showcase/entry\` |
| Reference DS workbench | ~1.1k lines in \`apps/web\` | \`@strut/ui-web/showcase/demos\` (\`WorkbenchMidBundle\`) | **apps/web −1.1k**; consumers lazy-import package demos |
| DS \`ControlsShowcase\` | \`apps/web\` component | \`@strut/ui-web/showcase/demos\` + \`ComponentsWorkbenchHost\` bridge | type-safe \`ShowcaseDemoPreferences\`; same lazy mid chunk |
| Notification boolean filters | invalid \`unreadOnly\` strings ignored | **400** via \`optionalQueryBoolean\` \`superRefine\` | aligns with strict list enums |
| ISO date list filters | invalid \`dateFrom\` / \`dateTo\` ignored | **400** via \`optionalIsoDateQuery\` + \`refineIsoDateRange\` | audit + records; inverted ranges fail |
| Trimmed list filters | whitespace \`resource\` / \`search\` ignored | **400** via \`optionalTrimmedQuery\` / \`optionalSearchQuery\` | audit, users, records |
| PG live HTTP test | raw \`app.request\` boilerplate | \`apiJson\` / \`switchWorkspace\` in \`api-postgres.test.ts\` | same coverage, less duplication |
| Noop PATCH bodies | \`200\` + \`updatedAt\` + audit noise | **400** \`partialWithAtLeastOneField\` / \`withAtLeastOneField\` | records, groups, workspaces, webhooks, settings, prefs, users, roles |
| Karya last-admin PGlite tests | 6 copy-paste HTTP cases | table-driven \`karyaLastAdminBlocks\` loop | same \`LAST_SUPER_ADMIN_PROTECTED\` coverage |
| Profile PATCH | \`name\` required every request | \`partialWithAtLeastOneField\` + Drizzle column whitelist | PGlite smoke \`jobTitle\`-only PATCH |
| PGlite records/workspace tests | separate pagination + usage describes | merged enterprise quota parity + single pagination test | fewer \`it\` boots, same assertions |
| Design system lazy showcases | 8+ per-tab showcase files | \`PatternShowcases.tsx\` + core tab files (\`CraftShowcases\` folded in) | fewer duplicate import blocks |
${apiPerfDeltaRows}
| Personal nav PUT noop | \`{}\` or client \`updatedAt\` only accepted | \`UpdatePersonalNavOverrideSchema\` on fields schema (server sets \`updatedAt\`) | core unit + \`apiExpectStandardWriteValidation\` |
| DS workbench chunk | separate \`WorkbenchPatternShowcases\` file | patterns folded into \`WorkbenchMidShowcases\` lazy chunk | one fewer lazy boundary + **−206** showcase LOC |
| PGlite nav + CSRF regressions | inline bodies in suite | \`TEST_INVALID_WORKSPACE_NAV_BODIES\` + \`apiExpectCrossSitePostBlocked\` | shared \`test-kit\` |
| Standard write validation bundle | partial route coverage | empty POSTs, bulk bad ids, CSRF, \`SYSTEM_ROLE_PROTECTED\`, nav XSS/path/folders, snooze | PGlite admin + live PG e2e |
| API test harness layout | 697-line \`test-kit.ts\` monolith | modular \`testing/*\` (\`test-kit\` ~48 lines) | AGENTS.md file hygiene |
| PGlite suite loops | inline \`for (const call)\` + session SQL | \`apiExpectCalls\`, \`apiExpectEmptyPageKeepsTotal\`, \`readLatestSessionExpiresAt\` | \`pglite.suites.ts\` **−~55** lines |
| DS \`WorkbenchShowcases\` | Motion + ExtendedCraft + split nav/layout | merged motion/nav/layout; craft in Forms | **−~70** ui-web-ds-tier TSX |
| DS marketing block | \`AiAgentic\` + \`EditorialTelemetry\` + SaaS cards | single \`MarketingShowcase\`; SaaS via \`@strut/ui-web/showcase\` | **−~16** ui-web-ds-tier TSX |
| Reference landing | 8 marketing TSX + preview panes | single \`LandingPage\` (BentoGrid pillars + DS CTA) | **−~900** repo TSX; route unchanged |
| Public sign-up workspace resolution | repeated DB resolve per hook/gate | email \`pendingSignupByEmail\` (gate remember → before peek → after take) | ALS removed; gate requires email; one resolve per attempt |
| Sign-up policy persistence | whitespace/empty role in DB could look configured | \`.trim()\` on read/merge in settings repo + service; SQL \`length(trim(role))\` + \`exists\` on \`roles\` | PGlite regressions |
| RBAC \`deleteRole\` vs signup default | role delete left dangling \`defaultSignupRoleId\` | \`settingsRepo.get\` guard before delete | PGlite delegated RBAC case |
| Settings PATCH (signup policy) | \`get\` + full-row \`update\` select | service passes \`knownCurrent\`; repo id-only probe | 1 fewer full settings read per signup-policy PATCH |
| \`GET /api/settings/public\` \`allowPublicSignUp\` | kernel default \`true\` | \`resolvePublicSignupWorkspace\` (\`signupEligibleWhere\`) | login \`?? false\`; maintenance + suspended ws regressions |
| Sign-up password gate | validate password then 403 when closed | 403 \`PUBLIC_SIGNUP_DISABLED_MESSAGE\` before password when no eligible ws | short password on closed signup → 403 not 400 |
| Pending signup email cache | remembered before password check | \`rememberPendingSignupWorkspace\` only after \`checkPasswordMinLength\` ok | same-email short-then-valid password PGlite case |
| \`signupEligibleWhere\` | active + public flag + role only | also \`maintenanceMode = false\` | public settings + sign-up blocked when ws in maintenance |
| Settings PATCH signup + maintenance | \`allowPublicSignUp\` could stay true under maintenance | service blocks enable; repo clears flag on \`maintenanceMode: true\` PATCH | PGlite GET settings during maintenance |
| BA user.create.after | take + ALS + re-resolve | \`takePendingSignupWorkspace(email)\` only | no post-create DB round-trips |
| BA user.create.before | peek + optional re-resolve | \`peekPendingSignupWorkspace\` only | gate always \`rememberPendingSignupWorkspace\` after email + password checks |
| Failed sign-up after gate | stale \`pendingSignupByEmail\` until overwrite | \`clearSignupPendingOnAuthFailure\` on BA 4xx (not 5xx) | PGlite duplicate-email case; api-lib 409 vs 500 |
| Live PG signup policy | PGlite-only sign-up regressions | \`api-postgres.test.ts\` public \`allowPublicSignUp\` + gate 400 w/o email | real \`signupEligibleWhere\` + password gate |
| Sign-up password gate | resolve before email check | email required (400) before \`findPublicSignupWorkspace\` | one DB resolve per successful sign-up attempt |
| \`usePublicSettings\` client | refetch every mount/focus | \`staleTime: 30_000\` + \`refetchOnWindowFocus: false\` | aligns with API \`max-age=30\` |
| PGlite signup policy regressions | 6 separate \`it\` + \`beforeEach\` resets | one sequential \`signup policy: …\` case | fewer harness cycles; same assertions |
| PGlite isolated test timeout | 5s Bun default on filtered runs | \`HEAVY_PG_HTTP_MS\` on delegated RBAC \`withTestApp\` case | root \`bun test --timeout 120000\` unchanged |
| API \`__tests__\` wall (\`BENCH_TESTS=1\`) | ~89.5 s (historical) | see Test suite table below | PGlite \`templateCache\`; root \`test\` timeout 120 s |

## Lines of code (TS/TSX/CSS)

| Package | Lines |
| --- | --- |
${locLines}
| **total** | **${total}** |

## LOC scopes (optional tier)

| Scope | Lines |
| --- | --- |
${locScopeLines}
| **ship-core** (total − scopes above) | **${shipCore}** |

## LOC reduction target (~50%)

| Milestone | Lines | Notes |
| --- | --- | --- |
| Overhaul baseline (total) | ${locBaseline} | \`scripts/bench/loc.ts\` TS/TSX/CSS scope |
| **Target (−50% total)** | **${locTarget}** | Full-repo cut; mostly moves so far |
| This snapshot (total) | ${total} | **${locRemaining > 0 ? `${locRemaining} lines remaining` : "at or below target"}** (${locPct}% removed vs baseline) |
| Ship-core baseline | ${locBaselineShipCore} | total minus api-tests, ui-web DS tier, apps/web DS shell |
| **Target (−50% ship-core)** | **${shipCoreTarget}** | Framework + product code without tests/reference DS |
| This snapshot (ship-core) | ${shipCore} | **${shipCoreRemaining > 0 ? `${shipCoreRemaining} lines remaining` : "at or below target"}** (${shipCorePct}% removed vs ship-core baseline) |
| Largest packages | packages/api, apps/web, packages/ui-web | ~47k lines combined (~77% of total) |
| Cut ledger (evidence) | scopes table (tests, DS tier, nav studio, landing) | **ship-core** = framework + product modules; **−50%** needs production cuts beyond reference chrome |

## Web bundle (\`apps/web/dist\`)

| Asset | Raw (bytes) | Gzip (bytes) |
| --- | --- | --- |
${bundleSection}

${bundle.distExists ? `\n**Total JS+CSS gzip (assets):** ${bundle.totalGzip}\n` : ""}

## API (PostgreSQL)

| Scenario | Pool queries | Wall time |
| --- | --- | --- |
${apiSection}

## Reference seed (PGlite)

| Scope | Wall time | Notes |
| --- | --- | --- |
${seedSection}

## Test suite (CI proxy)

| Scope | Wall time | Notes |
| --- | --- | --- |
${testSection}

> Pool query count includes Drizzle/Better Auth statements via wrapped \`pg.Pool.query\`. Use the same harness after optimizations for before/after comparison.
>
> **Auth LRU:** the cached \`/api/me\` row reuses hydrated permissions in-process after session + workspace resolution; compare wall time vs cold, not only pool query count.
`;

  mkdirSync(OUT_DIR, { recursive: true });
  const outPath = join(OUT_DIR, "baseline.md");
  writeFileSync(outPath, md, "utf8");
  Bun.spawnSync(["bunx", "biome", "check", "--write", outPath], { cwd: ROOT });
  console.log(`Wrote ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
