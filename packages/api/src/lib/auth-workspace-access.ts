import type { WorkspaceMembershipSummary } from "@strut/core";
import { workspaces } from "@strut/db/schema";

export const NO_WORKSPACE_ACCESS_MESSAGE =
  "You do not have access to any workspace" as const;

export type AuthSessionUserRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  isPlatformAdmin: boolean;
  activeWorkspaceId: string | null;
};

export const accessibleWorkspaceSelect = {
  id: workspaces.id,
  slug: workspaces.slug,
  name: workspaces.name,
  plan: workspaces.plan,
  region: workspaces.region,
  status: workspaces.status,
  authzVersion: workspaces.authzVersion,
} as const;

export type AccessibleWorkspaceRow = {
  [K in keyof typeof accessibleWorkspaceSelect]: (typeof workspaces.$inferSelect)[K];
};

export function membershipSummary(
  w: AccessibleWorkspaceRow,
  roleNames: readonly string[],
): WorkspaceMembershipSummary {
  return {
    id: w.id,
    slug: w.slug,
    name: w.name,
    plan: w.plan,
    status: w.status,
    region: w.region,
    roleNames: [...roleNames],
  };
}

export function pickMembershipSummary<T extends { id: string }>(
  summaries: readonly T[],
  workspaceId: string,
): T | undefined {
  return summaries.find((w) => w.id === workspaceId) ?? summaries[0];
}

export function pickActiveWorkspace<W extends { id: string; status: string }>(
  accessible: readonly W[],
  sessionWorkspaceId: string | null | undefined,
  isPlatformAdmin: boolean,
): W | undefined {
  const sessionWs = sessionWorkspaceId
    ? accessible.find((w) => w.id === sessionWorkspaceId)
    : undefined;
  return (
    (sessionWs && (isPlatformAdmin || sessionWs.status === "active")
      ? sessionWs
      : undefined) ??
    accessible.find((w) => w.status === "active") ??
    accessible[0]
  );
}
