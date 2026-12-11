import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");

export function benchApiTestSuiteMs(): { ms: number; exitCode: number } {
  const started = performance.now();
  const proc = Bun.spawnSync(
    ["bun", "test", "--timeout", "120000", "packages/api/src/__tests__"],
    {
      cwd: ROOT,
      stdout: "ignore",
      stderr: "pipe",
    },
  );
  return {
    ms: performance.now() - started,
    exitCode: proc.exitCode,
  };
}
