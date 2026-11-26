import type { AppSettings, UpdateAppSettingsInput } from "@strut/core";
import type { StrutDb } from "@strut/db";
import { appSettings } from "@strut/db/schema";
import { eq } from "drizzle-orm";
import type { MemoryStore } from "../../../shared/memory-store";

export interface SettingsRepository {
  get(): Promise<AppSettings>;
  update(input: UpdateAppSettingsInput): Promise<AppSettings>;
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
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: StrutDb) {}
  async get(): Promise<AppSettings> {
    const [row] = await this.db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, "default"));
    return {
      appName: row?.appName ?? "Strut Stack",
      tagline: row?.tagline ?? "Structural precision. Zero bloat.",
      allowPublicSignUp: row?.allowPublicSignUp ?? true,
      defaultSignupRoleId: row?.defaultSignupRoleId ?? "role_member",
      updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
    };
  }
  async update(input: UpdateAppSettingsInput): Promise<AppSettings> {
    const [row] = await this.db
      .update(appSettings)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(appSettings.id, "default"))
      .returning();
    return {
      appName: row?.appName ?? "Strut Stack",
      tagline: row?.tagline ?? "Structural precision. Zero bloat.",
      allowPublicSignUp: row?.allowPublicSignUp ?? true,
      defaultSignupRoleId: row?.defaultSignupRoleId ?? "role_member",
      updatedAt: row?.updatedAt.toISOString() ?? new Date().toISOString(),
    };
  }
}
