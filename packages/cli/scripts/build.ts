import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const pkgRoot = resolve(import.meta.dir, "..");
const distDir = resolve(pkgRoot, "dist");
const sourceTemplateDir = resolve(pkgRoot, "../../templates/client-app");
const targetTemplateDir = resolve(pkgRoot, "templates/client-app");

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

function runOrThrow(cmd: string[], cwd: string): void {
  const proc = Bun.spawnSync(cmd, {
    cwd,
    stdout: "inherit",
    stderr: "inherit",
  });
  if (proc.exitCode !== 0) {
    throw new Error(`Command failed (${proc.exitCode}): ${cmd.join(" ")}`);
  }
}

const binEntries = ["src/index.ts", "src/create-strut.ts"];
for (const entry of binEntries) {
  runOrThrow(
    [
      "bun",
      "build",
      "--target=bun",
      "--packages=external",
      "--banner=#!/usr/bin/env bun",
      entry,
      "--outdir",
      "dist",
    ],
    pkgRoot,
  );
}

runOrThrow(
  [
    "bun",
    "build",
    "--target=bun",
    "--packages=external",
    "src/lib.ts",
    "--outdir",
    "dist",
  ],
  pkgRoot,
);

runOrThrow(
  ["bunx", "tsc", "-p", "tsconfig.build.json", "--emitDeclarationOnly"],
  pkgRoot,
);

if (!existsSync(sourceTemplateDir)) {
  throw new Error(`Template directory not found: ${sourceTemplateDir}`);
}

rmSync(targetTemplateDir, { recursive: true, force: true });
mkdirSync(resolve(pkgRoot, "templates"), { recursive: true });
cpSync(sourceTemplateDir, targetTemplateDir, { recursive: true });

console.log(
  "@strut/cli build complete (dist/index.js, dist/create-strut.js, dist/lib.js, types, templates/client-app)",
);
