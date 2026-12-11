import { readFileSync } from "node:fs";
import path from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { applyGeneration, removeGeneration } from "./gen-crud/apply";
import {
  parseFieldsString,
  parseSpecJson,
  validateSlug,
} from "./gen-crud/types";

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx !== -1 ? args[idx + 1] : undefined;
}

async function resolveSpec(args: string[], rootDir: string) {
  const specFile = getArg(args, "--spec");
  if (specFile) {
    return parseSpecJson(readFileSync(path.resolve(rootDir, specFile), "utf8"));
  }
  let slug = getArg(args, "--name");
  let fieldsRaw = getArg(args, "--fields");
  if (!(slug || fieldsRaw)) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      slug = await rl.question("Module slug (e.g. invoices): ");
      fieldsRaw = await rl.question(
        "Fields (e.g. title:string,amountCents:money,status:enum(draft|paid)): ",
      );
    } finally {
      rl.close();
    }
  }
  if (!(slug && fieldsRaw)) {
    throw new Error("Both --name <slug> and --fields <spec> are required.");
  }
  return { slug: validateSlug(slug), fields: parseFieldsString(fieldsRaw) };
}

async function main() {
  const args = process.argv.slice(2);
  const rootDir = path.resolve(import.meta.dir, "..");
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const removeSlug = getArg(args, "--remove");

  if (removeSlug) {
    const res = await removeGeneration(removeSlug, { rootDir, dryRun });
    console.log(
      `${dryRun ? "[dry-run] Would remove" : "Removed"} ${removeSlug}: ${res.paths.length} paths, ${res.markers.length} markers`,
    );
    return;
  }

  const spec = await resolveSpec(args, rootDir);

  const plan = await applyGeneration(spec, { rootDir, dryRun, force });
  console.log(
    `${dryRun ? "[dry-run] Plan" : "Generated"} "${spec.slug}": ${plan.files.length} files, ${plan.markers.length} markers`,
  );
  if (dryRun) {
    for (const f of plan.files) console.log(`  + ${f.relPath}`);
    for (const m of plan.markers) console.log(`  ~ ${m.relPath} (${m.marker})`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
