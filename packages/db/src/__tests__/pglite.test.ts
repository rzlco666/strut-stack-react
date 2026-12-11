import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { withSystemDb, withTenantDb, withTenantScope } from "../client";
import { loadPermissionCatalog } from "../permission-catalog";
import { createPgliteDb } from "../pglite";

const PG_MS = 30_000;

describe("@strut/db pglite", () => {
  test(
    "migrates, applies RLS, and seeds demo users (templateCache)",
    async () => {
      const { db, close } = await createPgliteDb({
        seed: true,
        templateCache: true,
      });
      const rows = await db.execute(
        sql`SELECT email FROM "user" WHERE email = 'platform.admin@strut.dev'`,
      );
      expect(rows.rows.length).toBeGreaterThan(0);
      await close();
    },
    PG_MS,
  );

  test(
    "templateCache clones seeded template for another isolated instance",
    async () => {
      const first = await createPgliteDb({ seed: true, templateCache: true });
      const second = await createPgliteDb({ seed: true, templateCache: true });
      const rows = await second.db.execute(
        sql`SELECT email FROM "user" WHERE email = 'platform.admin@strut.dev'`,
      );
      expect(rows.rows.length).toBeGreaterThan(0);
      await second.close();
      await first.close();
    },
    PG_MS,
  );

  test(
    "in-memory bootstrap without templateCache",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      const rows = await db.execute(sql`SELECT 1 AS ok`);
      expect(rows.rows.length).toBe(1);
      await close();
    },
    PG_MS,
  );

  test(
    "withTenantDb reuses the same transaction for nested same-workspace calls",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      await withTenantDb(db, "ws_acme", async (outerTx) => {
        await withTenantDb(db, "ws_acme", async (innerTx) => {
          expect(innerTx).toBe(outerTx);
          const cfg = await innerTx.execute(
            sql`SELECT current_setting('app.tenant_id', true) AS tid`,
          );
          expect(cfg.rows[0]).toEqual({ tid: "ws_acme" });
        });
      });
      await expect(
        withTenantDb(db, "ws_acme", async () => {
          await withTenantDb(db, "ws_nova", async () => {});
        }),
      ).rejects.toThrow(/workspace mismatch/);
      await close();
    },
    PG_MS,
  );

  test(
    "loadPermissionCatalog caches permission rows per StrutDb handle",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      const first = await db.transaction(async (tx) =>
        loadPermissionCatalog(db, tx),
      );
      const second = await db.transaction(async (tx) =>
        loadPermissionCatalog(db, tx),
      );
      expect(first.length).toBeGreaterThan(0);
      expect(second).toBe(first);
      await close();
    },
    PG_MS,
  );

  test(
    "withTenantScope flips to system on same tx when workspace differs",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      await withTenantDb(db, "ws_acme", async (outerTx) => {
        await withTenantScope(db, "ws_nova", async (scopedTx) => {
          const role = await scopedTx.execute(sql`SELECT current_user AS u`);
          expect(role.rows[0]).toEqual({ u: "strut_system" });
        });
        const cfg = await outerTx.execute(
          sql`SELECT current_setting('app.tenant_id', true) AS tid`,
        );
        expect(cfg.rows[0]).toEqual({ tid: "ws_acme" });
      });
      await close();
    },
    PG_MS,
  );

  test(
    "withSystemDb inside withTenantDb reuses tx and restores tenant session",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      await withTenantDb(db, "ws_acme", async (outerTx) => {
        await withSystemDb(db, async (sysTx) => {
          const role = await sysTx.execute(sql`SELECT current_user AS u`);
          expect(role.rows[0]).toEqual({ u: "strut_system" });
        });
        const cfg = await outerTx.execute(
          sql`SELECT current_setting('app.tenant_id', true) AS tid`,
        );
        expect(cfg.rows[0]).toEqual({ tid: "ws_acme" });
      });
      await close();
    },
    PG_MS,
  );

  test(
    "withSystemDb inside withTenantDb rolls back savepoint on SQL error without poisoning outer tx",
    async () => {
      const { db, close } = await createPgliteDb({ seed: true });
      await withTenantDb(db, "ws_acme", async (outerTx) => {
        await expect(
          withSystemDb(db, async (sysTx) => {
            await sysTx.execute(sql`SELECT 1 / 0`);
          }),
        ).rejects.toThrow(/Failed query: SELECT 1 \/ 0/);
        const role = await outerTx.execute(sql`SELECT current_user AS u`);
        expect(role.rows[0]).toEqual({ u: "strut_app" });
        const cfg = await outerTx.execute(
          sql`SELECT current_setting('app.tenant_id', true) AS tid`,
        );
        expect(cfg.rows[0]).toEqual({ tid: "ws_acme" });
      });
      await close();
    },
    PG_MS,
  );
});
