import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { MemoryStore } from "../shared/memory-store";
import { AppError } from "./errors";

export const SESSION_COOKIE_NAME = "better-auth.session_token";

export function safeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function createMemoryAuthRoutes(
  store: MemoryStore,
  webOrigin = "http://localhost:5173",
) {
  const auth = new Hono();
  const isSecure = webOrigin.startsWith("https://");

  auth.get("/get-session", (c) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (!token) return c.json(null);
    const sess = store.sessions.find(
      (s) =>
        safeTokenEqual(s.token, token) && Date.parse(s.expiresAt) > Date.now(),
    );
    if (!sess) return c.json(null);
    const u = store.users.find((x) => x.id === sess.userId);
    if (!u || u.status === "suspended") return c.json(null);
    return c.json({
      session: { id: sess.id, userId: u.id, expiresAt: sess.expiresAt },
      user: { id: u.id, name: u.name, email: u.email, status: u.status },
    });
  });

  auth.post("/sign-in/email", async (c) => {
    const body = await c.req.json<{ email?: string; password?: string }>();
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const u = store.users.find((x) => x.email.toLowerCase() === email);
    if (!u || !(await Bun.password.verify(password, u.passwordHash))) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password", 401);
    }
    if (u.status === "suspended") {
      throw new AppError(
        "ACCOUNT_SUSPENDED",
        "Your account has been suspended",
        403,
      );
    }
    const token = crypto.randomUUID();
    const now = new Date();
    const ttlMs = store.settings.sessionTtlHours * 3600_000;
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    store.sessions.push({
      id: `sess_${crypto.randomUUID().slice(0, 8)}`,
      token,
      userId: u.id,
      ipAddress: c.req.header("x-forwarded-for") ?? "127.0.0.1",
      userAgent: c.req.header("user-agent") ?? null,
      expiresAt,
      createdAt: now.toISOString(),
    });
    setCookie(c, SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "Lax",
      path: "/",
      maxAge: store.settings.sessionTtlHours * 3600,
    });
    return c.json({
      user: { id: u.id, name: u.name, email: u.email, status: u.status },
    });
  });

  auth.post("/sign-up/email", async (c) => {
    if (!store.settings.allowPublicSignUp) {
      throw new AppError(
        "SIGNUP_DISABLED",
        "Public sign-up is currently disabled",
        403,
      );
    }
    const body = await c.req.json<{
      name?: string;
      email?: string;
      password?: string;
    }>();
    const name = body.name?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    if (
      name.length < 2 ||
      !email.includes("@") ||
      password.length < store.settings.minPasswordLength
    ) {
      throw new AppError("VALIDATION_ERROR", "Invalid sign-up payload", 400);
    }
    if (store.users.some((x) => x.email.toLowerCase() === email)) {
      throw new AppError("CONFLICT", "Email already registered", 409);
    }
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const passwordHash = await Bun.password.hash(password, {
      algorithm: "bcrypt",
      cost: 4,
    });
    store.users.push({
      id,
      name,
      email,
      passwordHash,
      status: "active",
      createdAt: now,
    });
    store.userRoles.set(id, new Set([store.settings.defaultSignupRoleId]));
    const token = crypto.randomUUID();
    const ttlMs = store.settings.sessionTtlHours * 3600_000;
    store.sessions.push({
      id: `sess_${crypto.randomUUID().slice(0, 8)}`,
      token,
      userId: id,
      ipAddress: c.req.header("x-forwarded-for") ?? "127.0.0.1",
      userAgent: c.req.header("user-agent") ?? null,
      expiresAt: new Date(Date.now() + ttlMs).toISOString(),
      createdAt: now,
    });
    setCookie(c, SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "Lax",
      path: "/",
      maxAge: store.settings.sessionTtlHours * 3600,
    });
    return c.json({ user: { id, name, email, status: "active" } }, 201);
  });

  auth.post("/sign-out", (c) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (token) {
      store.sessions = store.sessions.filter(
        (s) => !safeTokenEqual(s.token, token),
      );
    }
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/", secure: isSecure });
    return c.json({ success: true });
  });

  return auth;
}
