import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";

export interface CreateStrutAppOptions {
  targetDir: string;
  appName: string;
  slug?: string;
  strutVersion?: string;
  localTarballsDir?: string;
  registryUrl?: string;
  templateDir?: string;
}

export interface CreateStrutAppResult {
  targetDir: string;
  slug: string;
  appName: string;
  filesCreated: string[];
  offlineMode: boolean;
}

const TEXT_EXTENSIONS = new Set([
  ".json",
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".css",
  ".html",
  ".toml",
  ".yml",
  ".yaml",
  ".md",
  ".txt",
  ".tmpl",
]);

function deriveSlug(raw: string): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized.length > 0 ? normalized : "strut-app";
}

function resolveTemplateDir(override?: string): string {
  if (override) {
    const abs = resolve(override);
    if (!existsSync(abs)) {
      throw new Error(`Template directory not found: ${abs}`);
    }
    return abs;
  }
  const candidates = [
    resolve(import.meta.dir, "../templates/client-app"),
    resolve(import.meta.dir, "../../../../templates/client-app"),
    resolve(import.meta.dir, "../../templates/client-app"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `Could not locate templates/client-app. Searched: ${candidates.join(", ")}`,
  );
}

function collectFiles(rootDir: string, currentDir = rootDir): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(currentDir)) {
    const full = join(currentDir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectFiles(rootDir, full));
    } else {
      results.push(relative(rootDir, full));
    }
  }
  return results;
}

function findLocalTarballs(dir: string): Map<string, string> {
  const absDir = resolve(dir);
  if (!existsSync(absDir)) {
    throw new Error(`Local tarballs directory not found: ${absDir}`);
  }
  const map = new Map<string, string>();
  const knownPackages = [
    "tokens",
    "ui-web",
    "core",
    "db",
    "api",
    "admin-ui",
    "cli",
    "mcp-server",
  ];
  for (const entry of readdirSync(absDir)) {
    if (!entry.endsWith(".tgz")) {
      continue;
    }
    const lower = entry.toLowerCase();
    for (const pkg of knownPackages) {
      if (
        lower.startsWith(`strut-${pkg}-`) ||
        lower.startsWith(`strut-${pkg}.`) ||
        lower.startsWith(`@strut-${pkg}-`) ||
        lower.includes(`strut-${pkg}-`)
      ) {
        const absFile = resolve(absDir, entry).replace(/\\/g, "/");
        map.set(`@strut/${pkg}`, `file:${absFile}`);
      }
    }
  }
  return map;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rewritePackageJsonForLocalTarballs(
  rawJson: string,
  tarballs: ReadonlyMap<string, string>,
): string {
  const parsed: unknown = JSON.parse(rawJson);
  if (!isRecord(parsed)) {
    return rawJson;
  }
  for (const section of ["dependencies", "devDependencies"]) {
    const deps = parsed[section];
    if (!isRecord(deps)) {
      continue;
    }
    for (const [pkgName, tarballUrl] of tarballs.entries()) {
      if (pkgName in deps) {
        deps[pkgName] = tarballUrl;
      }
    }
  }
  const overrides: Record<string, unknown> = isRecord(parsed.overrides)
    ? { ...parsed.overrides }
    : {};
  for (const [pkgName, tarballUrl] of tarballs.entries()) {
    overrides[pkgName] = tarballUrl;
  }
  parsed.overrides = overrides;
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

function rewriteBunfig(
  content: string,
  offlineMode: boolean,
  registryUrl?: string,
): string {
  if (offlineMode) {
    const stripped = content
      .replace(/\n?# Scoped registry[\s\S]*?\[install\.scopes\][\s\S]*$/m, "")
      .replace(/\[install\.scopes\][\s\S]*$/m, "")
      .trimEnd();
    return `${stripped}\n\n# Offline local tarball mode — @strut packages resolved via file: tarballs.\n`;
  }
  return registryUrl
    ? content.replace("https://npm.pkg.github.com", registryUrl)
    : content;
}

export function createStrutAppProject(
  options: CreateStrutAppOptions,
): CreateStrutAppResult {
  const targetDir = resolve(options.targetDir);
  const appName = options.appName.trim() || basename(targetDir) || "Strut App";
  const slug = deriveSlug(options.slug ?? appName);
  const strutVersion = options.strutVersion?.trim() || "^0.2.0";
  const templateDir = resolveTemplateDir(options.templateDir);
  const localTarballs = options.localTarballsDir
    ? findLocalTarballs(options.localTarballsDir)
    : undefined;
  const offlineMode = Boolean(options.localTarballsDir);

  mkdirSync(targetDir, { recursive: true });
  const files = collectFiles(templateDir);
  const filesCreated: string[] = [];

  for (const relPath of files) {
    const srcPath = join(templateDir, relPath);
    const outRelPath = relPath.endsWith(".tmpl")
      ? relPath.slice(0, -".tmpl".length)
      : relPath;
    const dstPath = join(targetDir, outRelPath);
    const normalizedRel = outRelPath.replace(/\\/g, "/");
    mkdirSync(resolve(dstPath, ".."), { recursive: true });

    const ext = extname(relPath).toLowerCase();
    if (!TEXT_EXTENSIONS.has(ext)) {
      writeFileSync(dstPath, readFileSync(srcPath));
      filesCreated.push(normalizedRel);
      continue;
    }

    let content = readFileSync(srcPath, "utf8")
      .replaceAll("{{PROJECT_SLUG}}", slug)
      .replaceAll("{{APP_NAME}}", appName)
      .replaceAll("{{STRUT_VERSION}}", strutVersion);

    if (normalizedRel === "package.json" && localTarballs) {
      content = rewritePackageJsonForLocalTarballs(content, localTarballs);
    }
    if (normalizedRel === "bunfig.toml") {
      content = rewriteBunfig(content, offlineMode, options.registryUrl);
    }

    writeFileSync(dstPath, content, "utf8");
    filesCreated.push(normalizedRel);
  }

  return {
    targetDir,
    slug,
    appName,
    filesCreated,
    offlineMode,
  };
}
