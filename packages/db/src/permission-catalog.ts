import type { StrutDb, StrutTx } from "./client";
import { permissions } from "./schema";

type PermissionRow = typeof permissions.$inferSelect;

const catalogByDb = new WeakMap<StrutDb, PermissionRow[]>();

export async function loadPermissionCatalog(
  db: StrutDb,
  tx: StrutTx,
): Promise<PermissionRow[]> {
  const hit = catalogByDb.get(db);
  if (hit !== undefined) {
    return hit;
  }
  const rows = await tx.select().from(permissions);
  catalogByDb.set(db, rows);
  return rows;
}
