import type {
  NavigationBundle,
  PersonalNavOverride,
  Result,
  WorkspaceNavConfig,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { userNavigationPrefs, workspaceNavigation } from "@strut/db/schema";
import { and, eq } from "drizzle-orm";
import type { DbError } from "../../../lib/domain-error";
import { tenantDbRead } from "../../../lib/tenant-write";

import type { NavigationRepository } from "../domain/navigation.port";

export class DrizzleNavigationRepository implements NavigationRepository {
  constructor(private readonly db: StrutDb) {}

  async getBundle(
    workspaceId: string,
    userId: string,
  ): Promise<Result<NavigationBundle, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [wsRow] = await tx
        .select()
        .from(workspaceNavigation)
        .where(eq(workspaceNavigation.workspaceId, workspaceId));
      const [userRow] = await tx
        .select()
        .from(userNavigationPrefs)
        .where(
          and(
            eq(userNavigationPrefs.workspaceId, workspaceId),
            eq(userNavigationPrefs.userId, userId),
          ),
        );
      return {
        workspaceConfig: wsRow?.config ?? { version: 1, sections: [] },
        personalOverride: userRow?.override ?? null,
      };
    });
  }

  async saveWorkspace(
    workspaceId: string,
    userId: string,
    config: WorkspaceNavConfig,
  ): Promise<Result<WorkspaceNavConfig, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const now = new Date();
      await tx
        .insert(workspaceNavigation)
        .values({
          workspaceId,
          config,
          updatedBy: userId,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: workspaceNavigation.workspaceId,
          set: {
            config,
            updatedBy: userId,
            updatedAt: now,
          },
        });
      return config;
    });
  }

  async resetWorkspace(workspaceId: string): Promise<Result<void, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .delete(workspaceNavigation)
        .where(eq(workspaceNavigation.workspaceId, workspaceId));
    });
  }

  async savePersonal(
    workspaceId: string,
    userId: string,
    override: PersonalNavOverride,
  ): Promise<Result<PersonalNavOverride, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const now = new Date();
      await tx
        .insert(userNavigationPrefs)
        .values({
          workspaceId,
          userId,
          override,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [userNavigationPrefs.workspaceId, userNavigationPrefs.userId],
          set: {
            override,
            updatedAt: now,
          },
        });
      return override;
    });
  }

  async resetPersonal(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .delete(userNavigationPrefs)
        .where(
          and(
            eq(userNavigationPrefs.workspaceId, workspaceId),
            eq(userNavigationPrefs.userId, userId),
          ),
        );
    });
  }
}
