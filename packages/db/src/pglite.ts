import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { applyTenantRls } from "./apply-rls";
import type { StrutDb } from "./client";
import { defaultMigrationsFolder } from "./migrate";
import * as schema from "./schema";
import { seedStrutDatabase } from "./seed-runtime";

export type PgliteDatabase = ReturnType<typeof drizzle<typeof schema>>;

export interface PgliteHandle {
  readonly db: StrutDb;
  readonly client: PGlite;
  close(): Promise<void>;
}

const TEMPLATE_MARKER = ".strut-pglite-ready";

function migrationFingerprint(): string {
  const folder = defaultMigrationsFolder();
  const hash = createHash("sha256");
  for (const name of readdirSync(folder).sort()) {
    const path = join(folder, name);
    if (!statSync(path).isFile()) continue;
    hash.update(name);
    hash.update(readFileSync(path));
  }
  return hash.digest("hex").slice(0, 16);
}

let templateEnsure: Promise<string> | null = null;

async function ensureSeededTemplateDir(): Promise<string> {
  const templateDir = join(
    tmpdir(),
    `strut-pglite-template-${migrationFingerprint()}`,
  );
  if (existsSync(join(templateDir, TEMPLATE_MARKER))) {
    return templateDir;
  }
  if (!templateEnsure) {
    templateEnsure = (async () => {
      if (existsSync(join(templateDir, TEMPLATE_MARKER))) {
        return templateDir;
      }
      mkdirSync(templateDir, { recursive: true });
      const bootstrap = new PGlite(templateDir);
      const orm = drizzle(bootstrap, { schema });
      const bootstrapDb = orm as unknown as StrutDb;
      await migrate(orm, { migrationsFolder: defaultMigrationsFolder() });
      await applyTenantRls(bootstrapDb);
      await seedStrutDatabase(bootstrapDb);
      await bootstrap.close();
      writeFileSync(join(templateDir, TEMPLATE_MARKER), "1");
      return templateDir;
    })();
  }
  return templateEnsure;
}

async function openTemplatedPglite(): Promise<{
  client: PGlite;
  instanceDir: string;
}> {
  const templateDir = await ensureSeededTemplateDir();
  const instanceDir = join(tmpdir(), `strut-pglite-${crypto.randomUUID()}`);
  cpSync(templateDir, instanceDir, { recursive: true });
  return { client: new PGlite(instanceDir), instanceDir };
}

async function bootstrapInMemory(
  seed: boolean,
): Promise<{ client: PGlite; instanceDir: string | null }> {
  const client = new PGlite();
  const orm = drizzle(client, { schema });
  const db = orm as unknown as StrutDb;
  await migrate(orm, { migrationsFolder: defaultMigrationsFolder() });
  await applyTenantRls(db);
  if (seed) {
    await seedStrutDatabase(db);
  }
  return { client, instanceDir: null };
}

export async function createPgliteDb(options?: {
  seed?: boolean;
  /** Copy a seeded on-disk template (tests only — faster than migrate+seed). */
  templateCache?: boolean;
}): Promise<PgliteHandle> {
  const seed = options?.seed !== false;
  const useTemplate = options?.templateCache === true && seed;

  const { client, instanceDir } = useTemplate
    ? await openTemplatedPglite()
    : await bootstrapInMemory(seed);

  const orm = drizzle(client, { schema });
  const db = orm as unknown as StrutDb;

  return {
    db,
    client,
    close: async () => {
      await client.close();
      if (instanceDir) {
        rmSync(instanceDir, { recursive: true, force: true });
      }
    },
  };
}
