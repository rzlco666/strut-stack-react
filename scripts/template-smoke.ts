import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const prefix = "@strut/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function takeStrutPackages(deps: unknown): string[] {
  if (!isRecord(deps)) return [];
  const names: string[] = [];
  for (const key of Object.keys(deps)) {
    if (!key.startsWith(prefix)) continue;
    names.push(key.slice(prefix.length));
    delete deps[key];
  }
  return names;
}

const typesEntry = join(root, "packages", "api", "dist", "index.d.ts");
if (!existsSync(typesEntry)) {
  console.error("Build packages first: bun run build:packages");
  process.exit(1);
}

const dest = join(tmpdir(), `strut-client-smoke-${process.pid}`);
rmSync(dest, { recursive: true, force: true });
cpSync(join(root, "templates", "client-app"), dest, { recursive: true });

const pkgPath = join(dest, "package.json");
const parsed: unknown = JSON.parse(readFileSync(pkgPath, "utf8"));
if (!isRecord(parsed)) {
  console.error("templates/client-app/package.json is not an object");
  process.exit(1);
}
parsed.name = "strut-client-smoke";
const packages = new Set([
  ...takeStrutPackages(parsed.dependencies),
  ...takeStrutPackages(parsed.devDependencies),
]);
writeFileSync(pkgPath, `${JSON.stringify(parsed, null, 2)}\n`);
writeFileSync(join(dest, "bunfig.toml"), '[test]\nroot = "./src"\n');

const install = Bun.spawnSync(["bun", "install"], {
  cwd: dest,
  stdout: "inherit",
  stderr: "inherit",
});
if (install.exitCode !== 0) process.exit(install.exitCode ?? 1);

const scopeDir = join(dest, "node_modules", "@strut");
mkdirSync(scopeDir, { recursive: true });
const linkType = process.platform === "win32" ? "junction" : "dir";
for (const name of packages) {
  const target = join(root, "packages", name);
  if (!existsSync(target)) {
    console.error(`Missing package directory for @strut/${name}`);
    process.exit(1);
  }
  symlinkSync(target, join(scopeDir, name), linkType);
}

const check = Bun.spawnSync(["bun", "run", "typecheck"], {
  cwd: dest,
  stdout: "inherit",
  stderr: "inherit",
});
if (check.exitCode !== 0) {
  console.error(`Template smoke failed. App left at ${dest}`);
  process.exit(check.exitCode ?? 1);
}
rmSync(dest, { recursive: true, force: true });
console.log("Template smoke typecheck passed");
