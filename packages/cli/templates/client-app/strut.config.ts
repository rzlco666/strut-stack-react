import { defineStrutConfig } from "@strut/cli";

export default defineStrutConfig({
  appName: "{{APP_NAME}}",
  slug: "{{PROJECT_SLUG}}",
  paths: {
    schema: "src/db/schema.ts",
    rlsTables: "src/db/schema.ts",
    apiApp: "src/api/app.ts",
    modulesDir: "src/api/modules",
    pagesDir: "src/web/pages",
    overridesFile: "src/web/admin-overrides.ts",
    cssEntry: "src/web/app.css",
  },
  modules: [
    "users",
    "groups",
    "rbac",
    "workspaces",
    "audit",
    "notifications",
    "settings",
    "profile",
  ],
});
