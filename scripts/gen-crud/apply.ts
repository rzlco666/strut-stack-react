import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  insertApiImport,
  insertAtMarker,
  insertLineAtMarker,
  removeApiImport,
  removeFromMarker,
  removeLineMatching,
} from "./marker";
import { buildGenerationPlan, MARKER_FILES } from "./plan";
import { type CrudSpec, slugToPascal, validateSlug } from "./types";

export { buildGenerationPlan };

export async function applyGeneration(
  spec: CrudSpec,
  opts: { rootDir: string; dryRun: boolean; force: boolean; format?: boolean },
) {
  const plan = buildGenerationPlan(spec);
  const pascal = slugToPascal(spec.slug);
  if (!(opts.force || opts.dryRun)) {
    const existing = plan.files.find((f) =>
      existsSync(path.join(opts.rootDir, f.relPath)),
    );
    if (existing) {
      throw new Error(
        `Target "${existing.relPath}" already exists. Pass --force to overwrite.`,
      );
    }
  }
  if (opts.dryRun) return plan;

  for (const f of plan.files) {
    const full = path.join(opts.rootDir, f.relPath);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(
      full,
      `${f.content.replace(/\r\n/g, "\n").trimEnd()}\n`,
      "utf8",
    );
  }

  for (const m of plan.markers) {
    const full = path.join(opts.rootDir, m.relPath);
    let text = await Bun.file(full).text();
    if (m.relPath === "packages/api/src/modules/registry.ts") {
      text = insertApiImport(text, spec.slug, pascal);
    }
    if (
      m.relPath === "packages/core/src/index.ts" ||
      m.relPath === "packages/db/src/schema/index.ts"
    ) {
      text = insertLineAtMarker(text, m.marker, m.snippet);
    } else {
      text = insertAtMarker(text, m.marker, spec.slug, m.snippet);
    }
    writeFileSync(full, text.replace(/\r\n/g, "\n"), "utf8");
  }

  if (opts.format !== false) {
    const targets = [...plan.files.map((f) => f.relPath), ...MARKER_FILES];
    Bun.spawnSync(["bunx", "biome", "check", "--write", ...targets], {
      cwd: opts.rootDir,
    });
  }
  return plan;
}

export async function removeGeneration(
  rawSlug: string,
  opts: { rootDir: string; dryRun: boolean; format?: boolean },
) {
  const slug = validateSlug(rawSlug);
  const pascal = slugToPascal(slug);
  const paths = [
    `packages/core/src/schemas/${slug}.ts`,
    `packages/db/src/schema/${slug}.ts`,
    `packages/api/src/modules/${slug}`,
    `packages/api/src/__tests__/${slug}.generated.test.ts`,
    `apps/web/src/components/${slug}`,
    `apps/web/src/pages/${pascal}Page.tsx`,
  ];
  if (opts.dryRun) return { paths, markers: MARKER_FILES };

  for (const rel of paths) {
    rmSync(path.join(opts.rootDir, rel), { recursive: true, force: true });
  }
  for (const rel of MARKER_FILES) {
    const full = path.join(opts.rootDir, rel);
    let text = await Bun.file(full).text();
    if (rel === "packages/core/src/index.ts") {
      text = removeLineMatching(text, `"./schemas/${slug}"`);
    } else if (rel === "packages/db/src/schema/index.ts") {
      text = removeLineMatching(text, `"./${slug}"`);
    } else {
      text = removeFromMarker(text, slug);
    }
    if (rel === "packages/api/src/modules/registry.ts") {
      text = removeApiImport(text, slug);
    }
    writeFileSync(full, text.replace(/\r\n/g, "\n"), "utf8");
  }
  if (opts.format !== false) {
    Bun.spawnSync(["bunx", "biome", "check", "--write", ...MARKER_FILES], {
      cwd: opts.rootDir,
    });
  }
  return { paths, markers: MARKER_FILES };
}
