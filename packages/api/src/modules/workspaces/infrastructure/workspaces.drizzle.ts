import type {
  CreateWorkspaceInput,
  Result,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  apiKeys,
  records,
  user as userTable,
  webhookEndpoints,
  workspaces,
} from "@strut/db/schema";
import { eq, sql } from "drizzle-orm";
import { type DomainError, dbTry } from "../../../lib/domain-error";
import type { WorkspacesRepository } from "../domain/workspaces.port";

function mapWorkspace(
  w: typeof workspaces.$inferSelect,
  counts: {
    usedSeats: number;
    usedRecords: number;
    usedWebhooks: number;
    usedApiKeys: number;
  },
): WorkspaceItem {
  return {
    id: w.id,
    slug: w.slug,
    name: w.name,
    plan: w.plan as WorkspaceItem["plan"],
    domain: w.domain,
    domainVerified: w.domainVerified,
    region: w.region,
    seatLimit: w.seatLimit,
    recordLimit: w.recordLimit,
    webhookLimit: w.webhookLimit,
    status: w.status as WorkspaceItem["status"],
    ...counts,
    createdAt: w.createdAt.toISOString(),
    updatedAt: w.updatedAt.toISOString(),
  };
}

export class DrizzleWorkspacesRepository implements WorkspacesRepository {
  constructor(private readonly db: StrutDb) {}

  async list(): Promise<Result<WorkspaceItem[], DomainError>> {
    return dbTry(async () => {
      const [rows, [seatRow], [keyRow], recRows, whRows] = await Promise.all([
        this.db.select().from(workspaces).limit(100),
        this.db.select({ count: sql<number>`count(*)::int` }).from(userTable),
        this.db.select({ count: sql<number>`count(*)::int` }).from(apiKeys),
        this.db
          .select({
            workspaceId: records.workspaceId,
            count: sql<number>`count(*)::int`,
          })
          .from(records)
          .groupBy(records.workspaceId),
        this.db
          .select({
            workspaceId: webhookEndpoints.workspaceId,
            count: sql<number>`count(*)::int`,
          })
          .from(webhookEndpoints)
          .groupBy(webhookEndpoints.workspaceId),
      ]);
      const recMap = new Map(recRows.map((r) => [r.workspaceId, r.count]));
      const whMap = new Map(whRows.map((w) => [w.workspaceId, w.count]));
      const usedSeats = seatRow?.count ?? 0;
      const usedApiKeys = keyRow?.count ?? 0;
      return rows.map((w) =>
        mapWorkspace(w, {
          usedSeats,
          usedRecords: recMap.get(w.id) ?? 0,
          usedWebhooks: whMap.get(w.id) ?? 0,
          usedApiKeys,
        }),
      );
    });
  }

  async create(
    input: CreateWorkspaceInput,
  ): Promise<Result<WorkspaceItem, DomainError>> {
    return dbTry(async () => {
      const [created] = await this.db
        .insert(workspaces)
        .values({
          id: `ws_${crypto.randomUUID().slice(0, 8)}`,
          ...input,
          domainVerified: false,
          status: "active",
        })
        .returning();
      if (!created) throw new Error("Failed to create workspace");
      return mapWorkspace(created, {
        usedSeats: 1,
        usedRecords: 0,
        usedWebhooks: 0,
        usedApiKeys: 0,
      });
    }, "Workspace slug already exists");
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DomainError>> {
    return dbTry(async () => {
      const [updated] = await this.db
        .update(workspaces)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(workspaces.id, id))
        .returning();
      if (!updated) return null;
      return mapWorkspace(updated, {
        usedSeats: 1,
        usedRecords: 0,
        usedWebhooks: 0,
        usedApiKeys: 0,
      });
    }, "Workspace slug already exists");
  }
}
