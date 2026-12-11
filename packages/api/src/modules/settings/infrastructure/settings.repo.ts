import type {
  ApiKeyDto,
  AppSettings,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  Result,
  UpdateAppSettingsInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { apiKeys, appSettings } from "@strut/db/schema";
import { DEFAULT_APP_SETTINGS } from "@strut/db/workspace-bootstrap";
import { and, desc, eq } from "drizzle-orm";
import type { DbError } from "../../../lib/domain-error";
import { tenantDbRead } from "../../../lib/tenant-write";

import type { SettingsRepository } from "../domain/settings.port";

function hashKey(secret: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(secret);
  return hasher.digest("hex");
}

function mapSettingsRow(row?: typeof appSettings.$inferSelect): AppSettings {
  return {
    appName: row?.appName ?? DEFAULT_APP_SETTINGS.appName,
    tagline: row?.tagline ?? DEFAULT_APP_SETTINGS.tagline,
    supportEmail: row?.supportEmail ?? DEFAULT_APP_SETTINGS.supportEmail,
    glassIntensity: row?.glassIntensity ?? DEFAULT_APP_SETTINGS.glassIntensity,
    allowPublicSignUp:
      row?.allowPublicSignUp ?? DEFAULT_APP_SETTINGS.allowPublicSignUp,
    defaultSignupRoleId: (
      row?.defaultSignupRoleId ?? DEFAULT_APP_SETTINGS.defaultSignupRoleId
    ).trim(),
    minPasswordLength:
      row?.minPasswordLength ?? DEFAULT_APP_SETTINGS.minPasswordLength,
    sessionTtlHours:
      row?.sessionTtlHours ?? DEFAULT_APP_SETTINGS.sessionTtlHours,
    maintenanceMode:
      row?.maintenanceMode ?? DEFAULT_APP_SETTINGS.maintenanceMode,
    updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
  };
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: StrutDb) {}

  async get(workspaceId: string): Promise<Result<AppSettings, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [row] = await tx
        .select()
        .from(appSettings)
        .where(eq(appSettings.id, workspaceId));
      return mapSettingsRow(row);
    });
  }

  async update(
    workspaceId: string,
    input: UpdateAppSettingsInput,
    knownCurrent?: AppSettings,
  ): Promise<Result<AppSettings, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      let cur: AppSettings;
      let hasRow: boolean;
      if (knownCurrent) {
        const [rowProbe] = await tx
          .select({ id: appSettings.id })
          .from(appSettings)
          .where(eq(appSettings.id, workspaceId));
        hasRow = Boolean(rowProbe);
        cur = knownCurrent;
      } else {
        const [existing] = await tx
          .select()
          .from(appSettings)
          .where(eq(appSettings.id, workspaceId));
        hasRow = Boolean(existing);
        cur = mapSettingsRow(existing);
      }
      const maintenanceMode = input.maintenanceMode ?? cur.maintenanceMode;
      let allowPublicSignUp = input.allowPublicSignUp ?? cur.allowPublicSignUp;
      if (input.maintenanceMode === true) {
        allowPublicSignUp = false;
      }
      const merged = {
        id: workspaceId,
        appName: input.appName ?? cur.appName,
        tagline: input.tagline ?? cur.tagline,
        supportEmail: input.supportEmail ?? cur.supportEmail,
        glassIntensity: input.glassIntensity ?? cur.glassIntensity,
        allowPublicSignUp,
        defaultSignupRoleId: (
          input.defaultSignupRoleId ?? cur.defaultSignupRoleId
        ).trim(),
        minPasswordLength: input.minPasswordLength ?? cur.minPasswordLength,
        sessionTtlHours: input.sessionTtlHours ?? cur.sessionTtlHours,
        maintenanceMode,
        updatedAt: new Date(),
      };
      if (hasRow) {
        const [row] = await tx
          .update(appSettings)
          .set(merged)
          .where(eq(appSettings.id, workspaceId))
          .returning();
        return mapSettingsRow(row);
      }
      const [row] = await tx.insert(appSettings).values(merged).returning();
      return mapSettingsRow(row);
    });
  }

  async listApiKeys(
    workspaceId: string,
  ): Promise<Result<ApiKeyDto[], DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
    });
  }

  async createApiKey(
    workspaceId: string,
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
    });
  }

  async revokeApiKey(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const rows = await tx
        .update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(eq(apiKeys.workspaceId, workspaceId), eq(apiKeys.id, id)))
        .returning({ id: apiKeys.id });
      return rows.length > 0;
    });
  }
}
