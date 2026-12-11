import { applyTenantRls } from "./apply-rls";
import { createDb } from "./client";
import { seedStrutDatabase } from "./seed-runtime";

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed demo credentials in production");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to run db:seed");
    process.exit(1);
  }
  const db = createDb(url);
  await seedStrutDatabase(db);
  await applyTenantRls(db);
  console.log("Multi-tenant database seed + RLS completed.");
  process.exit(0);
}

main();
