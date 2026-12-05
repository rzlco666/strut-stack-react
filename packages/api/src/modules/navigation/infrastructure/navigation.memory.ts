import {
  type NavigationBundle,
  ok,
  type PersonalNavOverride,
  type Result,
  type WorkspaceNavConfig,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { NavigationRepository } from "../domain/navigation.port";

const EMPTY_WORKSPACE_CONFIG: WorkspaceNavConfig = { version: 1, sections: [] };

export class MemoryNavigationRepository implements NavigationRepository {
  constructor(private readonly store: MemoryStore) {}

  async getBundle(
    workspaceId: string,
    userId: string,
  ): Promise<Result<NavigationBundle, DbError>> {
    const ws = this.store.workspaceNavigation.get(workspaceId);
    const personal = this.store.userNavigationPrefs.get(
      `${workspaceId}:${userId}`,
    );
    return ok({
      workspaceConfig: ws ? structuredClone(ws.config) : EMPTY_WORKSPACE_CONFIG,
      personalOverride: personal ? structuredClone(personal.override) : null,
    });
  }

  async saveWorkspace(
    workspaceId: string,
    userId: string,
    config: WorkspaceNavConfig,
  ): Promise<Result<WorkspaceNavConfig, DbError>> {
    const now = new Date().toISOString();
    const cloned = structuredClone(config);
    this.store.workspaceNavigation.set(workspaceId, {
      config: cloned,
      updatedBy: userId,
      updatedAt: now,
    });
    return ok(structuredClone(cloned));
  }

  async resetWorkspace(workspaceId: string): Promise<Result<void, DbError>> {
    this.store.workspaceNavigation.delete(workspaceId);
    return ok(undefined);
  }

  async savePersonal(
    workspaceId: string,
    userId: string,
    override: PersonalNavOverride,
  ): Promise<Result<PersonalNavOverride, DbError>> {
    const now = new Date().toISOString();
    const cloned = structuredClone(override);
    this.store.userNavigationPrefs.set(`${workspaceId}:${userId}`, {
      override: cloned,
      updatedAt: now,
    });
    return ok(structuredClone(cloned));
  }

  async resetPersonal(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    this.store.userNavigationPrefs.delete(`${workspaceId}:${userId}`);
    return ok(undefined);
  }
}
