import type {
  ApiKeyDto,
  AppSettings,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  UpdateAppSettingsInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { apiKeys, appSettings } from "@strut/db/schema";
import { desc, eq } from "drizzle-orm";
import type { MemoryStore } from "../../../shared/memory-store";

export interface SettingsRepository {
  get(): Promise<AppSettings>;
  update(input: UpdateAppSettingsInput): Promise<AppSettings>;
  listApiKeys(): Promise<ApiKeyDto[]>;
  createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<CreateApiKeyResponse>;
  revokeApiKey(id: string): Promise<boolean>;
}

function hashKey(secret: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(secret);
  return hasher.digest("hex");
}

function mapSettingsRow(row?: typeof appSettings.$inferSelect): AppSettings {
  return {
    appName: row?.appName ?? "Strut Stack",
    tagline: row?.tagline ?? "Structural precision. Zero bloat.",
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
  async get(): Promise<AppSettings> {
    return { ...this.store.settings };
  }
  async update(input: UpdateAppSettingsInput): Promise<AppSettings> {
    this.store.settings = {
      ...this.store.settings,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.settings };
  }
  async listApiKeys(): Promise<ApiKeyDto[]> {
    return this.store.apiKeys.map(({ keyHash: _, ...rest }) => rest);
  }
  async createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<CreateApiKeyResponse> {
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
    return { key, secret };
  }
  async revokeApiKey(id: string): Promise<boolean> {
    const found = this.store.apiKeys.find((k) => k.id === id);
    if (!found) return false;
    found.revokedAt = new Date().toISOString();
    return true;
  }
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: StrutDb) {}
  async get(): Promise<AppSettings> {
    const [row] = await this.db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, "default"));
    return mapSettingsRow(row);
  }
  async update(input: UpdateAppSettingsInput): Promise<AppSettings> {
    const [row] = await this.db
      .update(appSettings)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(appSettings.id, "default"))
      .returning();
    return mapSettingsRow(row);
  }
  async listApiKeys(): Promise<ApiKeyDto[]> {
    const rows = await this.db
      .select()
      .from(apiKeys)
      .orderBy(desc(apiKeys.createdAt));
    return rows.map(({ keyHash: _, ...r }) => ({
      ...r,
      lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
      revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  async createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<CreateApiKeyResponse> {
    const secret = `sk_strut_${crypto.randomUUID().replaceAll("-", "")}`;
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
  }
  async revokeApiKey(id: string): Promise<boolean> {
    const updated = await this.db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(eq(apiKeys.id, id))
      .returning({ id: apiKeys.id });
    return updated.length > 0;
  }
}
