import { err, ok, type Result } from "@strut/core";
import {
  type StrutDb,
  type StrutTx,
  withSystemDb,
  withTenantDb,
} from "@strut/db";
import {
  records,
  webhookEndpoints,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { and, count, eq } from "drizzle-orm";
import { type DbError, dbTry, mapDbException } from "./domain-error";

export function tenantDbRead<T>(
  db: StrutDb,
  workspaceId: string,
  fn: (tx: StrutTx) => Promise<T>,
  conflictMessage = "Resource already exists",
) {
  return dbTry(() => withTenantDb(db, workspaceId, fn), conflictMessage);
}

export function systemDbRead<T>(
  db: StrutDb,
  fn: (tx: StrutTx) => Promise<T>,
  conflictMessage = "Resource already exists",
) {
  return dbTry(() => withSystemDb(db, fn), conflictMessage);
}

export class RecordQuotaExceeded extends Error {
  constructor(readonly limit: number) {
    super(`Workspace record limit (${limit}) reached`);
  }
}

export class SeatQuotaExceeded extends Error {
  constructor(readonly limit: number) {
    super(`Workspace seat limit (${limit}) reached`);
  }
}

export class WebhookQuotaExceeded extends Error {
  constructor(readonly limit: number) {
    super(`Workspace webhook limit (${limit}) reached`);
  }
}

type LimitField = "recordLimit" | "seatLimit" | "webhookLimit";

async function lockedWorkspaceLimit(
  tx: StrutTx,
  workspaceId: string,
  field: LimitField,
  fallback: number,
): Promise<number> {
  const [ws] = await tx
    .select({ limit: workspaces[field] })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update");
  return ws?.limit ?? fallback;
}

export async function assertRecordQuota(
  tx: StrutTx,
  workspaceId: string,
  incomingCount: number,
): Promise<void> {
  const limit = await lockedWorkspaceLimit(
    tx,
    workspaceId,
    "recordLimit",
    5000,
  );
  const [row] = await tx
    .select({ c: count() })
    .from(records)
    .where(eq(records.workspaceId, workspaceId));
  const current = row?.c ?? 0;
  if (current + incomingCount > limit) {
    throw new RecordQuotaExceeded(limit);
  }
}

export async function assertSeatQuota(
  tx: StrutTx,
  workspaceId: string,
  incomingCount: number,
): Promise<void> {
  const limit = await lockedWorkspaceLimit(tx, workspaceId, "seatLimit", 50);
  const [row] = await tx
    .select({ c: count() })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.status, "active"),
      ),
    );
  const current = row?.c ?? 0;
  if (current + incomingCount > limit) {
    throw new SeatQuotaExceeded(limit);
  }
}

export async function assertWebhookQuota(
  tx: StrutTx,
  workspaceId: string,
  incomingCount: number,
): Promise<void> {
  const limit = await lockedWorkspaceLimit(tx, workspaceId, "webhookLimit", 20);
  const [row] = await tx
    .select({ c: count() })
    .from(webhookEndpoints)
    .where(eq(webhookEndpoints.workspaceId, workspaceId));
  const current = row?.c ?? 0;
  if (current + incomingCount > limit) {
    throw new WebhookQuotaExceeded(limit);
  }
}

export type TenantWriteError =
  | DbError
  | { readonly type: "QUOTA_EXCEEDED"; readonly message: string };

export async function runTenantWrite<T>(
  db: StrutDb,
  workspaceId: string,
  fn: (tx: StrutTx) => Promise<T>,
  conflictMessage = "Resource already exists",
): Promise<Result<T, TenantWriteError>> {
  try {
    const data = await withTenantDb(db, workspaceId, fn);
    return ok(data);
  } catch (e) {
    if (
      e instanceof SeatQuotaExceeded ||
      e instanceof WebhookQuotaExceeded ||
      e instanceof RecordQuotaExceeded
    ) {
      return err({ type: "QUOTA_EXCEEDED", message: e.message } as const);
    }
    return mapDbException(e, conflictMessage);
  }
}
