import { err, ok, type Result } from "@strut/core";
import type { StrutTx } from "@strut/db";
import {
  session as sessionTable,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { and, eq } from "drizzle-orm";
import type { AuthContextUser } from "../shared/ports";
import { buildAuthContextUserFromAccess } from "./auth-hydrate-authz";
import { peekCachedAuthUser } from "./auth-user-cache";
import {
  type AccessibleWorkspaceRow,
  type AuthSessionUserRow,
  accessibleWorkspaceSelect,
  NO_WORKSPACE_ACCESS_MESSAGE,
  pickActiveWorkspace,
} from "./auth-workspace-access";
import type { DomainError } from "./domain-error";

type SessionWorkspaceAuthz = { workspaceId: string; authzVersion: number };

async function resolveHintedWorkspaceAuthz(
  tx: StrutTx,
  u: AuthSessionUserRow,
  hintedId: string,
): Promise<SessionWorkspaceAuthz | undefined> {
  const authzHintSelect = {
    id: accessibleWorkspaceSelect.id,
    authzVersion: accessibleWorkspaceSelect.authzVersion,
    status: accessibleWorkspaceSelect.status,
  } as const;
  const [hintedWs] = u.isPlatformAdmin
    ? await tx
        .select(authzHintSelect)
        .from(workspaces)
        .where(eq(workspaces.id, hintedId))
    : await tx
        .select(authzHintSelect)
        .from(workspaceMembers)
        .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
        .where(
          and(
            eq(workspaceMembers.userId, u.id),
            eq(workspaceMembers.status, "active"),
            eq(workspaces.id, hintedId),
          ),
        );
  if (!hintedWs || (!u.isPlatformAdmin && hintedWs.status === "suspended")) {
    return undefined;
  }
  return { workspaceId: hintedWs.id, authzVersion: hintedWs.authzVersion };
}

async function loadAccessibleWorkspaces(
  tx: StrutTx,
  u: AuthSessionUserRow,
): Promise<AccessibleWorkspaceRow[]> {
  if (u.isPlatformAdmin) {
    return tx.select(accessibleWorkspaceSelect).from(workspaces);
  }
  return tx
    .select(accessibleWorkspaceSelect)
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(
      and(
        eq(workspaceMembers.userId, u.id),
        eq(workspaceMembers.status, "active"),
      ),
    );
}

export async function hydrateAuthContextUser(
  tx: StrutTx,
  u: AuthSessionUserRow,
  sessionId: string,
  sessionWorkspaceAuthz?: SessionWorkspaceAuthz,
): Promise<Result<AuthContextUser, DomainError>> {
  const hintedId = u.activeWorkspaceId ?? null;
  let hintPeekKey: SessionWorkspaceAuthz | undefined;
  if (
    sessionWorkspaceAuthz &&
    u.isPlatformAdmin &&
    hintedId === sessionWorkspaceAuthz.workspaceId
  ) {
    hintPeekKey = sessionWorkspaceAuthz;
  } else if (hintedId) {
    hintPeekKey = await resolveHintedWorkspaceAuthz(tx, u, hintedId);
    if (hintPeekKey) {
      const fastCached = peekCachedAuthUser(
        sessionId,
        hintPeekKey.workspaceId,
        hintPeekKey.authzVersion,
      );
      if (fastCached) return ok(fastCached);
    }
  }

  const accessible = await loadAccessibleWorkspaces(tx, u);

  const activeWs =
    accessible.length === 0
      ? undefined
      : pickActiveWorkspace(accessible, u.activeWorkspaceId, u.isPlatformAdmin);
  if (!activeWs) {
    return err({
      type: "NO_WORKSPACE_ACCESS",
      message: NO_WORKSPACE_ACCESS_MESSAGE,
    } as const);
  }
  if (u.activeWorkspaceId !== activeWs.id) {
    await tx
      .update(sessionTable)
      .set({ activeWorkspaceId: activeWs.id })
      .where(eq(sessionTable.id, sessionId));
  }
  const cachedUser =
    hintPeekKey?.workspaceId === activeWs.id &&
    hintPeekKey?.authzVersion === activeWs.authzVersion
      ? undefined
      : peekCachedAuthUser(sessionId, activeWs.id, activeWs.authzVersion);
  if (cachedUser) return ok(cachedUser);

  return buildAuthContextUserFromAccess(tx, u, sessionId, activeWs, accessible);
}
