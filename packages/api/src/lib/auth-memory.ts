import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import type { MemoryStore } from "../shared/memory-store";
import { respondError } from "./respond";
import { validate } from "./validate";

export const SESSION_COOKIE_NAME = "better-auth.session_token";

const SignInBodySchema = z.object({
  email: z.string().default(""),
  password: z.string().default(""),
});

const SignUpBodySchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  password: z.string().default(""),
});

export function safeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function resolveDefaultWorkspaceForUser(
  store: MemoryStore,
  userId: string,
  isPlatformAdmin: boolean,
): string | null {
  const memberships = store.workspaceMembers.filter(
    (m) => m.userId === userId && m.status === "active",
  );
  const activeMem = memberships.find((m) =>
    store.workspaces.some(
      (w) => w.id === m.workspaceId && w.status === "active",
    ),
  );
  if (activeMem) return activeMem.workspaceId;
  if (memberships[0]) return memberships[0].workspaceId;
  if (isPlatformAdmin) {
    return (
      store.workspaces.find((w) => w.status === "active")?.id ??
      store.workspaces[0]?.id ??
      null
    );
  }
  return null;
}

export function createMemoryAuthRoutes(
  store: MemoryStore,
  webOrigin = "http://localhost:5173",
) {
  const isSecure = webOrigin.startsWith("https://");

  return new Hono()
    .get("/get-session", (c) => {
      const token = getCookie(c, SESSION_COOKIE_NAME);
      if (!token) return c.json(null);
      const sess = store.sessions.find(
        (s) =>
          safeTokenEqual(s.token, token) &&
          Date.parse(s.expiresAt) > Date.now(),
      );
      if (!sess) return c.json(null);
      const u = store.users.find((x) => x.id === sess.userId);
      if (!u || u.status === "suspended") return c.json(null);
      return c.json({
        session: {
          id: sess.id,
          userId: u.id,
          activeWorkspaceId: sess.activeWorkspaceId,
          expiresAt: sess.expiresAt,
        },
        user: {
          id: u.id,
          name: u.name,
          email: u.email,
          status: u.status,
          isPlatformAdmin: u.isPlatformAdmin,
        },
      });
    })
    .post("/sign-in/email", validate("json", SignInBodySchema), async (c) => {
      const body = c.req.valid("json");
      const email = body.email.trim().toLowerCase();
      const u = store.users.find((x) => x.email.toLowerCase() === email);
      if (!u || !(await Bun.password.verify(body.password, u.passwordHash))) {
        return respondError(c, {
          type: "UNAUTHORIZED",
          message: "Invalid email or password",
        });
      }
      if (u.status === "suspended") {
        return respondError(c, {
          type: "ACCOUNT_SUSPENDED",
          message: "Your account has been suspended",
        });
      }
      const activeWsId = resolveDefaultWorkspaceForUser(
        store,
        u.id,
        u.isPlatformAdmin,
      );
      const defaultSettings =
        store.settingsByWorkspace.get(activeWsId ?? "ws_acme") ??
        store.settingsByWorkspace.values().next().value;
      const ttlHours = defaultSettings?.sessionTtlHours ?? 168;
      const token = crypto.randomUUID();
      const now = new Date();
      store.sessions.push({
        id: `sess_${crypto.randomUUID().slice(0, 8)}`,
        token,
        userId: u.id,
        activeWorkspaceId: activeWsId,
        ipAddress: c.req.header("x-forwarded-for") ?? "127.0.0.1",
        userAgent: c.req.header("user-agent") ?? null,
        expiresAt: new Date(now.getTime() + ttlHours * 3600_000).toISOString(),
        createdAt: now.toISOString(),
      });
      setCookie(c, SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "Lax",
        path: "/",
        maxAge: ttlHours * 3600,
      });
      return c.json({
        user: {
          id: u.id,
          name: u.name,
          email: u.email,
          status: u.status,
          isPlatformAdmin: u.isPlatformAdmin,
        },
      });
    })
    .post("/sign-up/email", validate("json", SignUpBodySchema), async (c) => {
      const publicWs = store.workspaces.find(
        (w) =>
          w.status === "active" &&
          store.settingsByWorkspace.get(w.id)?.allowPublicSignUp,
      );
      if (!publicWs) {
        return respondError(c, {
          type: "SIGNUP_DISABLED",
          message: "Public sign-up is currently disabled",
        });
      }
      const wsSettings = store.settingsByWorkspace.get(publicWs.id);
      const minLen = wsSettings?.minPasswordLength ?? 8;
      const ttlHours = wsSettings?.sessionTtlHours ?? 168;
      const body = c.req.valid("json");
      const name = body.name.trim();
      const email = body.email.trim().toLowerCase();
      if (
        name.length < 2 ||
        !email.includes("@") ||
        body.password.length < minLen
      ) {
        return respondError(c, {
          type: "VALIDATION_ERROR",
          message: "Invalid sign-up payload",
        });
      }
      if (store.users.some((x) => x.email.toLowerCase() === email)) {
        return respondError(c, {
          type: "CONFLICT",
          message: "Email already registered",
        });
      }
      const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();
      const passwordHash = await Bun.password.hash(body.password, {
        algorithm: "bcrypt",
        cost: 4,
      });
      store.users.push({
        id,
        name,
        email,
        passwordHash,
        status: "active",
        isPlatformAdmin: false,
        createdAt: now,
      });
      store.workspaceMembers.push({
        workspaceId: publicWs.id,
        userId: id,
        status: "active",
        joinedAt: now,
      });
      const defaultRoleId =
        wsSettings?.defaultSignupRoleId ??
        store.roles.find(
          (r) => r.workspaceId === publicWs.id && r.slug === "member",
        )?.id;
      if (defaultRoleId) {
        store.userRoles.set(`${publicWs.id}:${id}`, new Set([defaultRoleId]));
      }
      const token = crypto.randomUUID();
      store.sessions.push({
        id: `sess_${crypto.randomUUID().slice(0, 8)}`,
        token,
        userId: id,
        activeWorkspaceId: publicWs.id,
        ipAddress: c.req.header("x-forwarded-for") ?? "127.0.0.1",
        userAgent: c.req.header("user-agent") ?? null,
        expiresAt: new Date(Date.now() + ttlHours * 3600_000).toISOString(),
        createdAt: now,
      });
      setCookie(c, SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "Lax",
        path: "/",
        maxAge: ttlHours * 3600,
      });
      return c.json(
        {
          user: {
            id,
            name,
            email,
            status: "active",
            isPlatformAdmin: false,
          },
        },
        201,
      );
    })
    .post("/sign-out", (c) => {
      const token = getCookie(c, SESSION_COOKIE_NAME);
      if (token) {
        store.sessions = store.sessions.filter(
          (s) => !safeTokenEqual(s.token, token),
        );
      }
      deleteCookie(c, SESSION_COOKIE_NAME, { path: "/", secure: isSecure });
      return c.json({ success: true });
    });
}
