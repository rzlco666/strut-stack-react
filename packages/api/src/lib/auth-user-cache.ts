import type { AuthContextUser } from "../shared/ports";

const AUTH_USER_CACHE_MAX = 512;
const AUTH_USER_CACHE_TTL_MS = 8_000;

interface CacheEntry {
  readonly user: AuthContextUser;
  readonly expiresAt: number;
  readonly sessionId: string;
  readonly workspaceId: string;
}

const authUserCache = new Map<string, CacheEntry>();
const warmSessionCache = new Map<string, CacheEntry>();

function authUserCacheKey(
  sessionId: string,
  workspaceId: string,
  authzVersion: number,
): string {
  return `${sessionId}:${workspaceId}:${authzVersion}`;
}

function getLru(
  map: Map<string, CacheEntry>,
  key: string,
): AuthContextUser | undefined {
  const entry = map.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return undefined;
  }
  map.delete(key);
  map.set(key, entry);
  return entry.user;
}

function setLru(
  map: Map<string, CacheEntry>,
  key: string,
  entry: CacheEntry,
): void {
  map.delete(key);
  map.set(key, entry);
  if (map.size <= AUTH_USER_CACHE_MAX) return;
  const oldest = map.keys().next().value;
  if (oldest) map.delete(oldest);
}

export function peekCachedAuthUser(
  sessionId: string,
  workspaceId: string,
  authzVersion: number,
): AuthContextUser | undefined {
  return getLru(
    authUserCache,
    authUserCacheKey(sessionId, workspaceId, authzVersion),
  );
}

export function rememberAuthUser(
  sessionId: string,
  workspaceId: string,
  authzVersion: number,
  user: AuthContextUser,
): void {
  setLru(
    authUserCache,
    authUserCacheKey(sessionId, workspaceId, authzVersion),
    {
      user,
      expiresAt: Date.now() + AUTH_USER_CACHE_TTL_MS,
      sessionId,
      workspaceId,
    },
  );
}

export function peekWarmSessionUser(
  sessionToken: string,
): AuthContextUser | undefined {
  return getLru(warmSessionCache, sessionToken);
}

export function rememberWarmSessionUser(
  sessionToken: string,
  sessionId: string,
  user: AuthContextUser,
): void {
  setLru(warmSessionCache, sessionToken, {
    user,
    expiresAt: Date.now() + AUTH_USER_CACHE_TTL_MS,
    sessionId,
    workspaceId: user.activeWorkspaceId,
  });
}

function deleteMatching(
  map: Map<string, CacheEntry>,
  pred: (key: string, entry: CacheEntry) => boolean,
): void {
  for (const [key, entry] of map.entries()) {
    if (pred(key, entry)) map.delete(key);
  }
}

export function invalidateAuthUserCacheForToken(sessionToken: string): void {
  const entry = warmSessionCache.get(sessionToken);
  warmSessionCache.delete(sessionToken);
  if (entry) invalidateAuthUserCacheForSession(entry.sessionId);
}

export function invalidateAuthUserCacheForSession(sessionId: string): void {
  const prefix = `${sessionId}:`;
  deleteMatching(authUserCache, (k) => k.startsWith(prefix));
  deleteMatching(warmSessionCache, (_k, e) => e.sessionId === sessionId);
}

export function invalidateAuthUserCacheForWorkspace(workspaceId: string): void {
  deleteMatching(authUserCache, (_k, e) => e.workspaceId === workspaceId);
  deleteMatching(warmSessionCache, (_k, e) => e.workspaceId === workspaceId);
}

export function invalidateAuthUserCacheForUser(userId: string): void {
  deleteMatching(authUserCache, (_k, e) => e.user.id === userId);
  deleteMatching(warmSessionCache, (_k, e) => e.user.id === userId);
}

/** Test-only: avoid cross-test pollution when authz version is stable. */
export function clearAuthUserCacheForTests(): void {
  authUserCache.clear();
  warmSessionCache.clear();
}
