import { err, ok, type Result } from "@strut/core";
import { type StrutDb, withSystemDb } from "@strut/db";
import {
  appSettings,
  roles,
  session as sessionTable,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { and, asc, eq, max, min, sql } from "drizzle-orm";
import type { DomainError } from "./domain-error";

export const PUBLIC_SIGNUP_DISABLED_MESSAGE =
  "Public sign-up is currently disabled";

export type PublicSignupWorkspace = {
  workspaceId: string;
  defaultSignupRoleId: string;
  minPasswordLength: number;
};

interface PendingSignupEntry {
  readonly target: PublicSignupWorkspace;
  readonly expiresAt: number;
}

const pendingSignupByEmail = new Map<string, PendingSignupEntry>();
const PENDING_SIGNUP_MAX = 64;
const PENDING_SIGNUP_TTL_MS = 60_000;

function normalizeSignupEmail(email: string): string {
  return email.trim().toLowerCase();
}

function pruneExpiredPendingSignups(now: number): void {
  for (const [key, entry] of pendingSignupByEmail.entries()) {
    if (now > entry.expiresAt) pendingSignupByEmail.delete(key);
  }
}

export function rememberPendingSignupWorkspace(
  email: string,
  target: PublicSignupWorkspace,
): void {
  const now = Date.now();
  pruneExpiredPendingSignups(now);
  const key = normalizeSignupEmail(email);
  const existing = pendingSignupByEmail.get(key);
  if (existing && now <= existing.expiresAt) return;
  pendingSignupByEmail.set(key, {
    target,
    expiresAt: now + PENDING_SIGNUP_TTL_MS,
  });
  if (pendingSignupByEmail.size <= PENDING_SIGNUP_MAX) return;
  const oldest = pendingSignupByEmail.keys().next().value;
  if (oldest) pendingSignupByEmail.delete(oldest);
}

export function peekPendingSignupWorkspace(email: string) {
  const key = normalizeSignupEmail(email);
  const entry = pendingSignupByEmail.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    pendingSignupByEmail.delete(key);
    return undefined;
  }
  return entry.target;
}

export function clearPendingSignupWorkspacesForTests(): void {
  pendingSignupByEmail.clear();
}

export function takePendingSignupWorkspace(
  email: string,
): PublicSignupWorkspace | undefined {
  const key = normalizeSignupEmail(email);
  const entry = pendingSignupByEmail.get(key);
  if (!entry) return undefined;
  pendingSignupByEmail.delete(key);
  return Date.now() > entry.expiresAt ? undefined : entry.target;
}

export function checkPasswordMinLength(
  password: string,
  minLength: number,
): Result<void, DomainError> {
  if (password.length < minLength) {
    return err({
      type: "VALIDATION_ERROR",
      message: `Password must be at least ${minLength} characters`,
      fieldErrors: { password: [`Minimum length is ${minLength}`] },
    });
  }
  return ok(undefined);
}

export async function loadSessionWorkspaceMinPasswordLength(
  db: StrutDb,
  sessionId: string,
): Promise<number> {
  return withSystemDb(db, async (tx) => {
    const [row] = await tx
      .select({ minPasswordLength: appSettings.minPasswordLength })
      .from(sessionTable)
      .innerJoin(
        appSettings,
        eq(sessionTable.activeWorkspaceId, appSettings.id),
      )
      .where(eq(sessionTable.id, sessionId));
    return row?.minPasswordLength ?? 8;
  });
}

export async function assertWorkspacePasswordPolicy(
  db: StrutDb,
  workspaceId: string,
  password: string,
): Promise<Result<void, DomainError>> {
  const minLength = await withSystemDb(db, async (tx) => {
    const [row] = await tx
      .select({ minPasswordLength: appSettings.minPasswordLength })
      .from(appSettings)
      .where(eq(appSettings.id, workspaceId));
    return row?.minPasswordLength ?? 8;
  });
  return checkPasswordMinLength(password, minLength);
}

function signupEligibleWhere() {
  return and(
    eq(workspaces.status, "active"),
    eq(appSettings.allowPublicSignUp, true),
    eq(appSettings.maintenanceMode, false),
    sql`length(trim(${appSettings.defaultSignupRoleId})) > 0`,
    sql`exists (select 1 from ${roles} where ${roles.workspaceId} = ${workspaces.id} and ${roles.id} = trim(${appSettings.defaultSignupRoleId}))`,
  );
}

export async function resolvePublicSignupWorkspace(
  db: StrutDb,
): Promise<PublicSignupWorkspace | null> {
  return withSystemDb(db, async (tx) => {
    const [target] = await tx
      .select({
        workspaceId: workspaces.id,
        defaultSignupRoleId: appSettings.defaultSignupRoleId,
        minPasswordLength: appSettings.minPasswordLength,
      })
      .from(appSettings)
      .innerJoin(workspaces, eq(appSettings.id, workspaces.id))
      .where(signupEligibleWhere())
      .orderBy(asc(workspaces.id))
      .limit(1);
    if (!target) return null;
    return {
      workspaceId: target.workspaceId,
      defaultSignupRoleId: target.defaultSignupRoleId.trim(),
      minPasswordLength: target.minPasswordLength,
    };
  });
}

async function loadUserMembershipSettingsAgg(
  db: StrutDb,
  userId: string,
  field: "minPasswordLength" | "sessionTtlHours",
): Promise<number> {
  const fallback = field === "minPasswordLength" ? 8 : 168;
  const value =
    field === "minPasswordLength"
      ? max(appSettings.minPasswordLength)
      : min(appSettings.sessionTtlHours);
  return withSystemDb(db, async (tx) => {
    const [row] = await tx
      .select({ value })
      .from(workspaceMembers)
      .innerJoin(appSettings, eq(workspaceMembers.workspaceId, appSettings.id))
      .where(
        and(
          eq(workspaceMembers.userId, userId),
          eq(workspaceMembers.status, "active"),
        ),
      );
    return row?.value ?? fallback;
  });
}

export const loadUserMaxMinPasswordLength = (db: StrutDb, userId: string) =>
  loadUserMembershipSettingsAgg(db, userId, "minPasswordLength");

export function sessionExpiresAtFromTtlHours(
  ttlHours: number,
  now = Date.now(),
) {
  return new Date(now + ttlHours * 3_600_000);
}

export const loadUserSessionTtlHours = (db: StrutDb, userId: string) =>
  loadUserMembershipSettingsAgg(db, userId, "sessionTtlHours");

export async function clampWorkspaceMemberSessions(
  db: StrutDb,
  workspaceId: string,
): Promise<void> {
  await withSystemDb(db, async (tx) => {
    await tx.execute(sql`
      WITH workspace_scope AS (
        SELECT user_id
        FROM workspace_members
        WHERE workspace_id = ${workspaceId}
          AND status = 'active'
      ),
      ttl AS (
        SELECT wm.user_id,
          COALESCE(MIN(app_settings.session_ttl_hours), 168)::int AS ttl_hours
        FROM workspace_members wm
        INNER JOIN app_settings ON wm.workspace_id = app_settings.id
        WHERE wm.status = 'active'
          AND wm.user_id IN (SELECT user_id FROM workspace_scope)
        GROUP BY wm.user_id
      )
      UPDATE session AS s
      SET
        expires_at = LEAST(
          s.expires_at,
          NOW() + (ttl.ttl_hours * INTERVAL '1 hour')
        ),
        updated_at = NOW()
      FROM ttl
      WHERE s.user_id = ttl.user_id
        AND s.expires_at > NOW() + (ttl.ttl_hours * INTERVAL '1 hour')
    `);
  });
}
