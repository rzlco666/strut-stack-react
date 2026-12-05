import { existsSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

export interface StrutPathsConfig {
  schema: string;
  rlsTables: string;
  apiApp: string;
  modulesDir: string;
  pagesDir: string;
  overridesFile: string;
  cssEntry: string;
}

export interface StrutConfig {
  appName: string;
  slug: string;
  paths: StrutPathsConfig;
  modules: readonly string[];
}

export interface StrutConfigInput {
  appName: string;
  slug: string;
  paths?: Partial<StrutPathsConfig>;
  modules?: readonly string[];
}

export const DEFAULT_STRUT_PATHS: StrutPathsConfig = {
  schema: "src/db/schema.ts",
  rlsTables: "src/db/schema.ts",
  apiApp: "src/api/app.ts",
  modulesDir: "src/api/modules",
  pagesDir: "src/web/pages",
  overridesFile: "src/web/admin-overrides.ts",
  cssEntry: "src/web/app.css",
};

export const DEFAULT_STRUT_MODULES: readonly string[] = [
  "users",
  "groups",
  "rbac",
  "workspaces",
  "audit",
  "notifications",
  "settings",
  "profile",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStringField(
  obj: Record<string, unknown>,
  key: string,
): string | undefined {
  const val = obj[key];
  return typeof val === "string" && val.length > 0 ? val : undefined;
}

function toSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.length > 0 ? cleaned : "strut-app";
}

export function defineStrutConfig(input: StrutConfigInput): StrutConfig {
  return {
    appName: input.appName,
    slug: input.slug,
    paths: {
      ...DEFAULT_STRUT_PATHS,
      ...input.paths,
    },
    modules: input.modules ? [...input.modules] : [...DEFAULT_STRUT_MODULES],
  };
}

function parseTsConfigText(text: string, fallbackDirName: string): StrutConfig {
  const pick = (key: string): string | undefined => {
    const match = new RegExp(`${key}\\s*:\\s*["']([^"']+)["']`).exec(text);
    return match?.[1];
  };
  const modulesMatch = /modules\s*:\s*\[([^\]]*)\]/s.exec(text);
  const parsedModules: string[] = [];
  if (modulesMatch?.[1]) {
    for (const m of modulesMatch[1].matchAll(/["']([^"']+)["']/g)) {
      if (m[1]) {
        parsedModules.push(m[1]);
      }
    }
  }
  const paths: Partial<StrutPathsConfig> = {};
  const pathKeys: readonly (keyof StrutPathsConfig)[] = [
    "schema",
    "rlsTables",
    "apiApp",
    "modulesDir",
    "pagesDir",
    "overridesFile",
    "cssEntry",
  ];
  for (const key of pathKeys) {
    const found = pick(key);
    if (found) {
      paths[key] = found;
    }
  }
  return defineStrutConfig({
    appName: pick("appName") ?? fallbackDirName,
    slug: pick("slug") ?? toSlug(fallbackDirName),
    paths,
    modules: parsedModules.length > 0 ? parsedModules : DEFAULT_STRUT_MODULES,
  });
}

function parseJsonConfig(raw: unknown, fallbackDirName: string): StrutConfig {
  if (!isRecord(raw)) {
    return defineStrutConfig({
      appName: fallbackDirName,
      slug: toSlug(fallbackDirName),
    });
  }
  const pathsObj = isRecord(raw.paths) ? raw.paths : {};
  const paths: Partial<StrutPathsConfig> = {};
  const pathKeys: readonly (keyof StrutPathsConfig)[] = [
    "schema",
    "rlsTables",
    "apiApp",
    "modulesDir",
    "pagesDir",
    "overridesFile",
    "cssEntry",
  ];
  for (const key of pathKeys) {
    const found = readStringField(pathsObj, key);
    if (found) {
      paths[key] = found;
    }
  }
  const modules = Array.isArray(raw.modules)
    ? raw.modules.filter((m): m is string => typeof m === "string")
    : DEFAULT_STRUT_MODULES;
  return defineStrutConfig({
    appName: readStringField(raw, "appName") ?? fallbackDirName,
    slug: readStringField(raw, "slug") ?? toSlug(fallbackDirName),
    paths,
    modules: modules.length > 0 ? modules : DEFAULT_STRUT_MODULES,
  });
}

export async function loadStrutConfig(cwd: string): Promise<StrutConfig> {
  const dirName = basename(resolve(cwd)) || "strut-app";
  const jsonPath = resolve(cwd, "strut.config.json");
  if (existsSync(jsonPath)) {
    const parsed: unknown = JSON.parse(readFileSync(jsonPath, "utf8"));
    return parseJsonConfig(parsed, dirName);
  }
  const tsPath = resolve(cwd, "strut.config.ts");
  if (existsSync(tsPath)) {
    const text = readFileSync(tsPath, "utf8");
    return parseTsConfigText(text, dirName);
  }
  return defineStrutConfig({
    appName: dirName,
    slug: toSlug(dirName),
  });
}
