import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const scriptPath = resolve(import.meta.dir, "..", "check-hex.ts");

function runCheckHex(cwd: string) {
  return Bun.spawnSync(["bun", "run", scriptPath], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
}

describe("check-hex guard", () => {
  test("rejects text-white and bg-black utilities in apps/web/src", () => {
    const tmp = mkdtempSync(join(tmpdir(), "strut-check-hex-"));
    try {
      mkdirSync(join(tmp, "apps/web/src"), { recursive: true });
      writeFileSync(
        join(tmp, "apps/web/src/Sample.tsx"),
        '<span className="text-white bg-black/50">bad</span>\n',
        "utf8",
      );
      const res = runCheckHex(tmp);
      const stderr = new TextDecoder().decode(res.stderr);
      expect(res.exitCode).toBe(1);
      expect(stderr).toContain("text-white");
      expect(stderr).toContain("bg-black/50");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
