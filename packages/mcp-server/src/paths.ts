import { readFileSync } from "node:fs";
import path from "node:path";

export interface UiCatalogEntry {
  name: string;
  category: "foundation" | "primitive" | "motion" | "data-table";
  summary: string;
  keyProps: string[];
  filePath: string;
  usage: string;
  rules: string[];
}

export interface UiCatalog {
  version: string;
  components: UiCatalogEntry[];
}

export function resolveStrutRoot(): string {
  return path.resolve(
    process.env.STRUT_ROOT ?? path.resolve(import.meta.dir, "../../.."),
  );
}

export function loadUiCatalog(root: string): UiCatalog {
  const catalogPath = path.resolve(root, "packages/ui-web/catalog.json");
  return JSON.parse(readFileSync(catalogPath, "utf8")) as UiCatalog;
}

export function resolveWhitelistedUiFile(
  root: string,
  entryFilePath: string,
): string {
  const uiSrcDir = path.resolve(root, "packages/ui-web/src");
  const fullPath = path.resolve(root, "packages/ui-web", entryFilePath);
  const rel = path.relative(uiSrcDir, fullPath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path traversal rejected: ${entryFilePath}`);
  }
  return fullPath;
}
