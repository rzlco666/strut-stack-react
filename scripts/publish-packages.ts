import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const registry = "https://npm.pkg.github.com";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPublishable(
  dir: string,
): { name: string; version: string } | null {
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) return null;
  const parsed: unknown = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (!isRecord(parsed) || parsed.private === true) return null;
  if (typeof parsed.name !== "string" || typeof parsed.version !== "string") {
    return null;
  }
  if (!parsed.name.startsWith("@strut/")) return null;
  return { name: parsed.name, version: parsed.version };
}

const owner = process.env.GITHUB_REPOSITORY_OWNER ?? "";
if (owner !== "strut") {
  const where = owner.length > 0 ? ` (this run is ${owner})` : "";
  console.log(
    `Skipping GitHub Packages publish: the @strut scope only publishes from the strut owner${where}.`,
  );
  process.exit(0);
}

const token = process.env.NODE_AUTH_TOKEN ?? process.env.GITHUB_TOKEN ?? "";
if (token.length < 8) {
  console.error("Missing GITHUB_TOKEN for GitHub Packages publish.");
  process.exit(1);
}

writeFileSync(
  join(homedir(), ".npmrc"),
  `@strut:registry=${registry}\n//npm.pkg.github.com/:_authToken=${token}\n`,
);

const build = Bun.spawnSync(["bun", "run", "build:packages"], {
  cwd: root,
  stdout: "inherit",
  stderr: "inherit",
});
if (build.exitCode !== 0) process.exit(build.exitCode ?? 1);

for (const entry of readdirSync(join(root, "packages"))) {
  const dir = join(root, "packages", entry);
  const pkg = readPublishable(dir);
  if (!pkg) continue;
  const res = await fetch(`${registry}/${encodeURIComponent(pkg.name)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.ok) {
    const meta: unknown = await res.json();
    if (
      isRecord(meta) &&
      isRecord(meta.versions) &&
      Object.hasOwn(meta.versions, pkg.version)
    ) {
      console.log(`Skipping ${pkg.name}@${pkg.version} (already published)`);
      continue;
    }
  }
  console.log(`Publishing ${pkg.name}@${pkg.version}...`);
  const proc = Bun.spawnSync(
    ["bun", "publish", "--access", "restricted", "--registry", registry],
    { cwd: dir, stdout: "inherit", stderr: "inherit" },
  );
  if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1);
}
