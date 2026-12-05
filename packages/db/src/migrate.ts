import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

export interface RunMigrationsOptions {
  databaseUrl: string;
  migrationsFolder?: string;
}

export function defaultMigrationsFolder(): string {
  return fileURLToPath(new URL("../drizzle", import.meta.url));
}

export async function runMigrations(
  options: RunMigrationsOptions,
): Promise<void> {
  const pool = new Pool({
    connectionString: options.databaseUrl,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  try {
    const db = drizzle(pool);
    await migrate(db, {
      migrationsFolder: options.migrationsFolder ?? defaultMigrationsFolder(),
    });
  } finally {
    await pool.end();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to run db:migrate");
    process.exit(1);
  }
  const migrationsFolder = process.env.MIGRATIONS_FOLDER;
  await runMigrations(
    migrationsFolder
      ? { databaseUrl: url, migrationsFolder }
      : { databaseUrl: url },
  );
  console.log("Database migrations applied.");
  process.exit(0);
}
