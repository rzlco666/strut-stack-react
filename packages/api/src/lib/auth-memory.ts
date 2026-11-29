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
        session: { id: sess.id, userId: u.id, expiresAt: sess.expiresAt },
        user: { id: u.id, name: u.name, email: u.email, status: u.status },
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
      const token = crypto.randomUUID();
      const now = new Date();
      const ttlMs = store.settings.sessionTtlHours * 3600_000;
      store.sessions.push({
        id: `sess_${crypto.randomUUID().slice(0, 8)}`,
        token,
        userId: u.id,
        ipAddress: c.req.header("x-forwarded-for") ?? "127.0.0.1",
        userAgent: c.req.header("user-agent") ?? null,
        expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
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
    })
    .post("/sign-up/email", validate("json", SignUpBodySchema), async (c) => {
      if (!store.settings.allowPublicSignUp) {
        return respondError(c, {
          type: "SIGNUP_DISABLED",
          message: "Public sign-up is currently disabled",
        });
      }
      const body = c.req.valid("json");
      const name = body.name.trim();
      const email = body.email.trim().toLowerCase();
      if (
        name.length < 2 ||
        !email.includes("@") ||
        body.password.length < store.settings.minPasswordLength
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
