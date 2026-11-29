import {
  type ApiKeyDto,
  type AppSettings,
  type CreateApiKeyInput,
  type CreateApiKeyResponse,
  ok,
  type Result,
  type UpdateAppSettingsInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { apiKeys, appSettings } from "@strut/db/schema";
import { desc, eq } from "drizzle-orm";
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
    appName: row?.appName ?? "Strut Stack",
    tagline: row?.tagline ?? "Ship admin apps on day one",
    supportEmail: row?.supportEmail ?? "ops@strut.dev",
    glassIntensity:
      (row?.glassIntensity as AppSettings["glassIntensity"]) ?? "liquid",
    allowPublicSignUp: row?.allowPublicSignUp ?? true,
    defaultSignupRoleId: row?.defaultSignupRoleId ?? "role_member",
    minPasswordLength: row?.minPasswordLength ?? 8,
    sessionTtlHours: row?.sessionTtlHours ?? 168,
    maintenanceMode: row?.maintenanceMode ?? false,
    updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
  };
}

export class MemorySettingsRepository implements SettingsRepository {
  constructor(private readonly store: MemoryStore) {}
  async get(): Promise<Result<AppSettings, DbError>> {
    return ok({ ...this.store.settings });
  }
  async update(
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DbError>> {
    const cur = this.store.settings;
    this.store.settings = {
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
    return ok({ ...this.store.settings });
  }
  async listApiKeys(): Promise<Result<ApiKeyDto[], DbError>> {
    return ok(this.store.apiKeys.map(({ keyHash: _, ...rest }) => rest));
  }
  async createApiKey(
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
    this.store.apiKeys.unshift({ ...key, keyHash: hashKey(secret) });
    return ok({ key, secret });
  }
  async revokeApiKey(id: string): Promise<Result<boolean, DbError>> {
    const found = this.store.apiKeys.find((k) => k.id === id);
    if (!found) return ok(false);
    found.revokedAt = new Date().toISOString();
    return ok(true);
  }
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: StrutDb) {}
  async get(): Promise<Result<AppSettings, DbError>> {
    return dbTry(async () => {
      const [row] = await this.db
        .select()
        .from(appSettings)
        .where(eq(appSettings.id, "default"));
      return mapSettingsRow(row);
    });
  }
  async update(
    input: UpdateAppSettingsInput,
  ): Promise<Result<AppSettings, DbError>> {
    const defaults = mapSettingsRow();
    return dbTry(async () => {
      const [row] = await this.db
        .insert(appSettings)
        .values({
          id: "default",
          appName: input.appName ?? defaults.appName,
          tagline: input.tagline ?? defaults.tagline,
          supportEmail: input.supportEmail ?? defaults.supportEmail,
          glassIntensity: input.glassIntensity ?? defaults.glassIntensity,
          allowPublicSignUp:
            input.allowPublicSignUp ?? defaults.allowPublicSignUp,
          defaultSignupRoleId:
            input.defaultSignupRoleId ?? defaults.defaultSignupRoleId,
          minPasswordLength:
            input.minPasswordLength ?? defaults.minPasswordLength,
          sessionTtlHours: input.sessionTtlHours ?? defaults.sessionTtlHours,
          maintenanceMode: input.maintenanceMode ?? defaults.maintenanceMode,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: appSettings.id,
          set: { ...input, updatedAt: new Date() },
        })
        .returning();
      return mapSettingsRow(row);
    });
  }
  async listApiKeys(): Promise<Result<ApiKeyDto[], DbError>> {
    return dbTry(async () => {
      const rows = await this.db
        .select({
          id: apiKeys.id,
          name: apiKeys.name,
          prefix: apiKeys.prefix,
          scopes: apiKeys.scopes,
          createdBy: apiKeys.createdBy,
          lastUsedAt: apiKeys.lastUsedAt,
          revokedAt: apiKeys.revokedAt,
          createdAt: apiKeys.createdAt,
        })
        .from(apiKeys)
        .orderBy(desc(apiKeys.createdAt))
        .limit(100);
      return rows.map((r) => ({
        ...r,
        lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }));
    });
  }
  async createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>> {
    const secret = `sk_strut_${crypto.randomUUID().replaceAll("-", "")}`;
    return dbTry(async () => {
      const [row] = await this.db
        .insert(apiKeys)
        .values({
          id: `key_${crypto.randomUUID().slice(0, 8)}`,
          name: input.name,
          prefix: secret.slice(0, 14),
          keyHash: hashKey(secret),
          scopes: input.scopes,
          createdBy,
        })
        .returning();
      if (!row) throw new Error("Failed to insert API key");
      const { keyHash: _, ...rest } = row;
      return {
        key: {
          ...rest,
          lastUsedAt: null,
          revokedAt: null,
          createdAt: row.createdAt.toISOString(),
        },
        secret,
      };
    });
  }
  async revokeApiKey(id: string): Promise<Result<boolean, DbError>> {
    return dbTry(async () => {
      const updated = await this.db
        .update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(eq(apiKeys.id, id))
        .returning({ id: apiKeys.id });
      return updated.length > 0;
    });
  }
}
