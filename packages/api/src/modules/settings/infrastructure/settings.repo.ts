import {
  type ApiKeyDto,
  type AppSettings,
  type CreateApiKeyInput,
  type CreateApiKeyResponse,
  ok,
  type Result,
  type UpdateAppSettingsInput,
} from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { apiKeys, appSettings } from "@strut/db/schema";
import { SEED_SETTINGS } from "@strut/db/seed-data";
import { and, desc, eq } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { SettingsRepository } from "../domain/settings.port";

function hashKey(secret: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(secret);
  return hasher.digest("hex");
}

function mapSettingsRow(row?: typeof appSettings.$inferSelect): AppSettings {
  return {
    appName: row?.appName ?? SEED_SETTINGS.appName,
    tagline: row?.tagline ?? SEED_SETTINGS.tagline,
    supportEmail: row?.supportEmail ?? SEED_SETTINGS.supportEmail,
    glassIntensity: row?.glassIntensity ?? "liquid",
    allowPublicSignUp: row?.allowPublicSignUp ?? true,
    defaultSignupRoleId: row?.defaultSignupRoleId ?? "role_acme_member",
    minPasswordLength: row?.minPasswordLength ?? 8,
    sessionTtlHours: row?.sessionTtlHours ?? 168,
    maintenanceMode: row?.maintenanceMode ?? false,
    updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
  };
}

export class MemorySettingsRepository implements SettingsRepository {
  constructor(private readonly store: MemoryStore) {}

  async get(workspaceId: string): Promise<Result<AppSettings, DbError>> {
    const cur = this.store.settingsByWorkspace.get(workspaceId);
    return ok(
      cur
        ? { ...cur }
        : { ...SEED_SETTINGS, updatedAt: new Date().toISOString() },
    );
  }

  async update(
    workspaceId: string,
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DbError>> {
    const cur = this.store.settingsByWorkspace.get(workspaceId) ?? {
      ...SEED_SETTINGS,
    };
    const next: AppSettings = {
      appName: input.appName ?? cur.appName,
      tagline: input.tagline ?? cur.tagline,
      supportEmail: input.supportEmail ?? cur.supportEmail,
      glassIntensity: input.glassIntensity ?? cur.glassIntensity,
      allowPublicSignUp: input.allowPublicSignUp ?? cur.allowPublicSignUp,
      defaultSignupRoleId: input.defaultSignupRoleId ?? cur.defaultSignupRoleId,
      minPasswordLength: input.minPasswordLength ?? cur.minPasswordLength,
      sessionTtlHours: input.sessionTtlHours ?? cur.sessionTtlHours,
      maintenanceMode: input.maintenanceMode ?? cur.maintenanceMode,
      updatedAt: new Date().toISOString(),
    };
    this.store.settingsByWorkspace.set(workspaceId, next);
    return ok({ ...next });
  }

  async listApiKeys(
    workspaceId: string,
  ): Promise<Result<ApiKeyDto[], DbError>> {
    return ok(
      this.store.apiKeys
        .filter((k) => k.workspaceId === workspaceId)
        .map(({ keyHash: _, workspaceId: _w, ...rest }) => rest),
    );
  }

  async createApiKey(
    workspaceId: string,
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>> {
    const secret = `sk_strut_${crypto.randomUUID().replaceAll("-", "")}`;
    const key: ApiKeyDto = {
      id: `key_${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      prefix: secret.slice(0, 14),
      scopes: input.scopes,
      createdBy,
      lastUsedAt: null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.store.apiKeys.unshift({
      ...key,
      workspaceId,
      keyHash: hashKey(secret),
    });
    return ok({ key, secret });
  }

  async revokeApiKey(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>> {
    const found = this.store.apiKeys.find(
      (k) => k.workspaceId === workspaceId && k.id === id,
    );
    if (!found) return ok(false);
    found.revokedAt = new Date().toISOString();
    return ok(true);
  }
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: StrutDb) {}

  async get(workspaceId: string): Promise<Result<AppSettings, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .select()
          .from(appSettings)
          .where(eq(appSettings.id, workspaceId));
        return mapSettingsRow(row);
      }),
    );
  }

  async update(
    workspaceId: string,
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [existing] = await tx
          .select()
          .from(appSettings)
          .where(eq(appSettings.id, workspaceId));
        const cur = mapSettingsRow(existing);
        const merged = {
          id: workspaceId,
          appName: input.appName ?? cur.appName,
          tagline: input.tagline ?? cur.tagline,
          supportEmail: input.supportEmail ?? cur.supportEmail,
          glassIntensity: input.glassIntensity ?? cur.glassIntensity,
          allowPublicSignUp: input.allowPublicSignUp ?? cur.allowPublicSignUp,
          defaultSignupRoleId:
            input.defaultSignupRoleId ?? cur.defaultSignupRoleId,
          minPasswordLength: input.minPasswordLength ?? cur.minPasswordLength,
          sessionTtlHours: input.sessionTtlHours ?? cur.sessionTtlHours,
          maintenanceMode: input.maintenanceMode ?? cur.maintenanceMode,
          updatedAt: new Date(),
        };
        if (existing) {
          const [row] = await tx
            .update(appSettings)
            .set(merged)
            .where(eq(appSettings.id, workspaceId))
            .returning();
          return mapSettingsRow(row);
        }
        const [row] = await tx.insert(appSettings).values(merged).returning();
        return mapSettingsRow(row);
      }),
    );
  }

  async listApiKeys(
    workspaceId: string,
  ): Promise<Result<ApiKeyDto[], DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(apiKeys)
          .where(eq(apiKeys.workspaceId, workspaceId))
          .orderBy(desc(apiKeys.createdAt))
          .limit(50);
        return rows.map((r) => ({
          id: r.id,
          name: r.name,
          prefix: r.prefix,
          scopes: r.scopes,
          createdBy: r.createdBy,
          lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
          revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
        }));
      }),
    );
  }

  async createApiKey(
    workspaceId: string,
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const secret = `sk_strut_${crypto.randomUUID().replaceAll("-", "")}`;
        const id = `key_${crypto.randomUUID().slice(0, 8)}`;
        const [row] = await tx
          .insert(apiKeys)
          .values({
            id,
            workspaceId,
            name: input.name,
            prefix: secret.slice(0, 14),
            keyHash: hashKey(secret),
            scopes: input.scopes,
            createdBy,
          })
          .returning();
        if (!row) throw new Error("Failed to create API key");
        return {
          key: {
            id: row.id,
            name: row.name,
            prefix: row.prefix,
            scopes: row.scopes,
            createdBy: row.createdBy,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: row.createdAt.toISOString(),
          },
          secret,
        };
      }),
    );
  }

  async revokeApiKey(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .update(apiKeys)
          .set({ revokedAt: new Date() })
          .where(and(eq(apiKeys.workspaceId, workspaceId), eq(apiKeys.id, id)))
          .returning({ id: apiKeys.id });
        return rows.length > 0;
      }),
    );
  }
}
