import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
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

export interface StrutResolvedLayout {
  mode: "monorepo" | "consumer";
  root: string;
  uiWebDir: string;
  uiCatalogPath: string;
  tokensDir: string;
  tokensCssPath: string | null;
}

export interface TokensSourceFiles {
  mode: "monorepo" | "consumer";
  tokensCssPath: string | null;
  colorsPath: string | null;
  presetsPath: string | null;
  radiiPath: string | null;
  springsPath: string | null;
}

function detectLayout(candidateDir: string): StrutResolvedLayout | null {
  const root = path.resolve(candidateDir);

  const monorepoCatalog = path.join(root, "packages/ui-web/catalog.json");
  if (existsSync(monorepoCatalog)) {
    const uiWebDir = path.resolve(root, "packages/ui-web");
    const tokensDir = path.resolve(root, "packages/tokens");
    const tokensCss = path.join(tokensDir, "src/tokens.css");
    return {
      mode: "monorepo",
      root,
      uiWebDir,
      uiCatalogPath: monorepoCatalog,
      tokensDir,
      tokensCssPath: existsSync(tokensCss) ? tokensCss : null,
    };
  }

  const consumerCatalog = path.join(
    root,
    "node_modules/@strut/ui-web/catalog.json",
  );
  if (existsSync(consumerCatalog)) {
    const uiWebDir = path.resolve(root, "node_modules/@strut/ui-web");
    const tokensDir = path.resolve(root, "node_modules/@strut/tokens");
    const cssCandidates = [
      path.join(tokensDir, "dist/tokens.css"),
      path.join(tokensDir, "src/tokens.css"),
      path.join(tokensDir, "tokens.css"),
    ];
    const tokensCssPath = cssCandidates.find((p) => existsSync(p)) ?? null;
    return {
      mode: "consumer",
      root,
      uiWebDir,
      uiCatalogPath: consumerCatalog,
      tokensDir,
      tokensCssPath,
    };
  }

  return null;
}

function walkAncestors(startDir: string): string[] {
  const dirs: string[] = [];
  let current = path.resolve(startDir);
  while (true) {
    dirs.push(current);
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return dirs;
}

export function resolveStrutLayout(root: string): StrutResolvedLayout {
  const layout = detectLayout(root);
  if (!layout) {
    throw new Error("Invalid STRUT_ROOT: catalog.json not found");
  }
  return layout;
}

export function resolveStrutRoot(): string {
  const explicit = process.env.STRUT_ROOT;
  if (explicit !== undefined && explicit.length > 0) {
    return resolveStrutLayout(explicit).root;
  }

  const candidates = [
    path.resolve(import.meta.dir, "../../.."),
    ...walkAncestors(process.cwd()),
  ];
  for (const candidate of candidates) {
    const layout = detectLayout(candidate);
    if (layout) return layout.root;
  }

  throw new Error("Invalid STRUT_ROOT: catalog.json not found");
}

export function loadUiCatalog(root: string): UiCatalog {
  const layout = resolveStrutLayout(root);
  return JSON.parse(readFileSync(layout.uiCatalogPath, "utf8")) as UiCatalog;
}

export function resolveTokensSourceFiles(root: string): TokensSourceFiles {
  const layout = resolveStrutLayout(root);
  const pick = (rel: string): string | null => {
    const full = path.join(layout.tokensDir, rel);
    return existsSync(full) ? full : null;
  };
  const themePresetsPath = path.join(
    layout.uiWebDir,
    "src/showcase/theme-presets.ts",
  );
  return {
    mode: layout.mode,
    tokensCssPath: layout.tokensCssPath,
    colorsPath: pick("src/colors.ts"),
    presetsPath:
      pick("src/presets.ts") ??
      (existsSync(themePresetsPath) ? themePresetsPath : null),
    radiiPath: pick("src/radii.ts"),
    springsPath: pick("src/springs.ts"),
  };
}

function assertContainedRealpath(
  baseDir: string,
  fullPath: string,
  original: string,
): string {
  const rel = path.relative(baseDir, fullPath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path traversal rejected: ${original}`);
  }
  const realBase = realpathSync(baseDir);
  const realTarget = realpathSync(fullPath);
  const realRel = path.relative(realBase, realTarget);
  if (!realRel || realRel.startsWith("..") || path.isAbsolute(realRel)) {
    throw new Error(`Symlink escape rejected: ${original}`);
  }
  return realTarget;
}

function pathExistsOrSymlink(targetPath: string): boolean {
  try {
    lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function normalizeRelativeUiPath(entryFilePath: string): string {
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
  return normalized;
}

export function resolveWhitelistedUiFile(
  root: string,
  entryFilePath: string,
): string {
  const normalized = normalizeRelativeUiPath(entryFilePath);

  const layout = resolveStrutLayout(root);
  const uiSrcDir = path.resolve(layout.uiWebDir, "src");

  if (layout.mode === "monorepo") {
    const fullPath = path.resolve(layout.uiWebDir, normalized);
    return assertContainedRealpath(uiSrcDir, fullPath, entryFilePath);
  }

  const uiDistDir = path.resolve(layout.uiWebDir, "dist");

  if (normalized.startsWith("dist/")) {
    const fullDistPath = path.resolve(layout.uiWebDir, normalized);
    return assertContainedRealpath(uiDistDir, fullDistPath, entryFilePath);
  }

  if (!normalized.startsWith("src/")) {
    throw new Error(`Path traversal rejected: ${entryFilePath}`);
  }

  const fullSrcPath = path.resolve(layout.uiWebDir, normalized);
  if (existsSync(uiSrcDir) && pathExistsOrSymlink(fullSrcPath)) {
    return assertContainedRealpath(uiSrcDir, fullSrcPath, entryFilePath);
  }

  if (existsSync(uiDistDir)) {
    const stem = normalized.slice("src/".length).replace(/\.(?:tsx|ts)$/, "");
    const distCandidates = [
      path.resolve(uiDistDir, `${stem}.d.ts`),
      path.resolve(uiDistDir, `${stem}.js`),
      path.resolve(uiDistDir, "index.d.ts"),
    ];
    for (const candidate of distCandidates) {
      if (existsSync(candidate)) {
        return assertContainedRealpath(uiDistDir, candidate, entryFilePath);
      }
    }
  }

  return assertContainedRealpath(uiSrcDir, fullSrcPath, entryFilePath);
}
