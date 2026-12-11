import {
  renderApiIndex,
  renderApiPort,
  renderApiRoutes,
  renderApiService,
} from "./templates-api";
import { renderApiDrizzleRepo } from "./templates-api-drizzle";
import { renderApiTest } from "./templates-api-test";
import { renderCoreSchema } from "./templates-core";
import { renderCoreMarkers } from "./templates-core-markers";
import { renderDbSchema } from "./templates-db";
import { renderWebPage } from "./templates-web";
import { renderWebSheet } from "./templates-web-sheet";
import { type CrudSpec, slugToCamel, slugToPascal, slugToSnake } from "./types";

export const MARKER_FILES = [
  "packages/core/src/index.ts",
  "packages/core/src/rbac/permissions.ts",
  "packages/core/src/i18n/en.ts",
  "packages/core/src/i18n/id.ts",
  "packages/db/src/schema/index.ts",
  "packages/db/src/schema/rls.ts",
  "packages/api/src/modules/registry.ts",
  "apps/web/src/router.tsx",
  "apps/web/src/components/layout/nav-config.ts",
];

export function buildGenerationPlan(spec: CrudSpec) {
  const s = spec.slug;
  const pascal = slugToPascal(s);
  const camel = slugToCamel(s);
  const table = slugToSnake(s);
  const coreM = renderCoreMarkers(spec);

  const files = [
    {
      relPath: `packages/core/src/schemas/${s}.ts`,
      content: renderCoreSchema(spec),
    },
    {
      relPath: `packages/db/src/schema/${s}.ts`,
      content: renderDbSchema(spec),
    },
    {
      relPath: `packages/api/src/modules/${s}/domain/${s}.port.ts`,
      content: renderApiPort(spec),
    },
    {
      relPath: `packages/api/src/modules/${s}/application/${s}.service.ts`,
      content: renderApiService(spec),
    },
    {
      relPath: `packages/api/src/modules/${s}/infrastructure/${s}.drizzle.ts`,
      content: renderApiDrizzleRepo(spec),
    },
    {
      relPath: `packages/api/src/modules/${s}/presentation/${s}.routes.ts`,
      content: renderApiRoutes(spec),
    },
    {
      relPath: `packages/api/src/modules/${s}/index.ts`,
      content: renderApiIndex(spec),
    },
    {
      relPath: `packages/api/src/__tests__/${s}.generated.test.ts`,
      content: renderApiTest(spec),
    },
    {
      relPath: `apps/web/src/components/${s}/${pascal}FormSheet.tsx`,
      content: renderWebSheet(spec),
    },
    {
      relPath: `apps/web/src/pages/${pascal}Page.tsx`,
      content: renderWebPage(spec),
    },
  ];

  const markers = [
    {
      relPath: "packages/core/src/index.ts",
      marker: "// @strut:gen:core-exports",
      snippet: coreM.exports,
    },
    {
      relPath: "packages/core/src/rbac/permissions.ts",
      marker: "// @strut:gen:permissions",
      snippet: coreM.permissions,
    },
    {
      relPath: "packages/core/src/i18n/en.ts",
      marker: "// @strut:gen:i18n-en",
      snippet: coreM.i18nEn,
    },
    {
      relPath: "packages/core/src/i18n/id.ts",
      marker: "// @strut:gen:i18n-id",
      snippet: coreM.i18nId,
    },
    {
      relPath: "packages/db/src/schema/index.ts",
      marker: "// @strut:gen:db-schema",
      snippet: `export * from "./${s}";`,
    },
    {
      relPath: "packages/db/src/schema/rls.ts",
      marker: "// @strut:gen:rls-tables",
      snippet: `"${table}",`,
    },
    {
      relPath: "packages/api/src/modules/registry.ts",
      marker: "// @strut:gen:api-modules",
      snippet: `{
      id: "${s}",
      basePath: "/${s}",
      permissions: ["${s}:read", "${s}:create", "${s}:update", "${s}:delete"],
      register: (app, ctx) => {
        const bundle = getBundle(ctx);
        if (!ctx.db) {
          throw new Error("${pascal} module requires a database connection");
        }
        app.route(
          "/",
          mount${pascal}Module({
            db: ctx.db,
            auditService: bundle.auditService,
          }),
        );
      },
    },`,
    },
    {
      relPath: "apps/web/src/router.tsx",
      marker: "// @strut:gen:web-routes",
      snippet: `createRoute({ getParentRoute: () => dashboardRoute, path: "/${s}", component: lazyRouteComponent(() => import("./pages/${pascal}Page"), "${pascal}Page") }),`,
    },
    {
      relPath: "apps/web/src/components/layout/nav-config.ts",
      marker: "// @strut:gen:web-nav",
      snippet: `{ to: "/dashboard/${s}", labelKey: "nav.${camel}", icon: Database, permission: "${s}:read" },`,
    },
  ];

  return { files, markers };
}
