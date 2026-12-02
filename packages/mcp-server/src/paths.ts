import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

const WINDOWS_RESERVED_NAME =
  /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i;

export interface UiCatalogEntry {
  name: string;
  category: "foundation" | "primitive" | "motion" | "data-table";
  group?: string;
  replacesNative?: string;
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
  const root = path.resolve(
    process.env.STRUT_ROOT ?? path.resolve(import.meta.dir, "../../.."),
  );
  if (!existsSync(path.join(root, "packages/ui-web/catalog.json"))) {
    throw new Error("Invalid STRUT_ROOT: catalog.json not found");
  }
  return root;
}

export function loadUiCatalog(root: string): UiCatalog {
  const catalogPath = path.resolve(root, "packages/ui-web/catalog.json");
  return JSON.parse(readFileSync(catalogPath, "utf8")) as UiCatalog;
}

export function resolveWhitelistedUiFile(
  root: string,
  entryFilePath: string,
): string {
  const normalized = entryFilePath.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || normalized.includes(":")) {
    throw new Error(`Invalid path: ${entryFilePath}`);
  }
  for (const seg of normalized.split("/")) {
    if (
      !seg ||
      seg === "." ||
      seg === ".." ||
      seg.endsWith(".") ||
      seg.endsWith(" ") ||
      WINDOWS_RESERVED_NAME.test(seg)
    ) {
      throw new Error(`Path component rejected: ${entryFilePath}`);
    }
  }
  const uiSrcDir = path.resolve(root, "packages/ui-web/src");
  const fullPath = path.resolve(root, "packages/ui-web", normalized);
  const rel = path.relative(uiSrcDir, fullPath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path traversal rejected: ${entryFilePath}`);
  }
  const realBase = realpathSync(uiSrcDir);
  const realTarget = realpathSync(fullPath);
  const realRel = path.relative(realBase, realTarget);
  if (!realRel || realRel.startsWith("..") || path.isAbsolute(realRel)) {
    throw new Error(`Symlink escape rejected: ${entryFilePath}`);
  }
  return realTarget;
}
