import { type StrutDb, withSystemDb } from "@strut/db";
import { verification } from "@strut/db/schema";
import { and, eq, gt } from "drizzle-orm";
import {
  checkPasswordMinLength,
  loadSessionWorkspaceMinPasswordLength,
  loadUserMaxMinPasswordLength,
  PUBLIC_SIGNUP_DISABLED_MESSAGE,
  rememberPendingSignupWorkspace,
  resolvePublicSignupWorkspace,
  takePendingSignupWorkspace,
} from "./workspace-security-policy";

const SIGN_UP_PATH = "/api/auth/sign-up/email";
const CHANGE_PASSWORD_PATH = "/api/auth/change-password";
const RESET_PASSWORD_PATH = "/api/auth/reset-password";

export function isAuthEmailSignUpPost(req: Request): boolean {
  return req.method === "POST" && new URL(req.url).pathname === SIGN_UP_PATH;
}

function authPolicyResponse(message: string, status: number): Response {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function readJsonBody(
  req: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.clone().json();
    if (!body || typeof body !== "object") return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

function readStringField(
  body: Record<string, unknown>,
  field: string,
): string | null {
  const value = body[field];
  return typeof value === "string" ? value : null;
}

async function resolveResetPasswordUserId(
  db: StrutDb,
  token: string,
): Promise<string | null> {
  const identifier = `reset-password:${token}`;
  return withSystemDb(db, async (tx) => {
    const [row] = await tx
      .select({ userId: verification.value })
      .from(verification)
      .where(
        and(
          eq(verification.identifier, identifier),
          gt(verification.expiresAt, new Date()),
        ),
      )
      .limit(1);
    return row?.userId ?? null;
  });
}

type PasswordGateAuth = {
  api: {
    getSession: (input: {
      headers: Headers;
    }) => Promise<{ session?: { id?: string } } | null>;
  };
};

async function checkSignUpPolicy(
  db: StrutDb,
  body: Record<string, unknown> | null,
): Promise<Response | null> {
  if (!body) return null;
  const email = readStringField(body, "email");
  const password = readStringField(body, "password");
  if (!email?.trim()) return authPolicyResponse("Email is required", 400);
  if (!password) return authPolicyResponse("Password is required", 400);
  const signup = await resolvePublicSignupWorkspace(db);
  if (!signup) return authPolicyResponse(PUBLIC_SIGNUP_DISABLED_MESSAGE, 403);
  const check = checkPasswordMinLength(password, signup.minPasswordLength);
  if (!check.ok) return authPolicyResponse(check.error.message, 400);
  rememberPendingSignupWorkspace(email, signup);
  return null;
}

async function checkChangePasswordPolicy(
  db: StrutDb,
  betterAuth: PasswordGateAuth | null,
  req: Request,
  body: Record<string, unknown> | null,
): Promise<Response | null> {
  if (!(body && betterAuth)) return null;
  const newPassword = readStringField(body, "newPassword");
  if (!newPassword) return null;
  const sess = await betterAuth.api.getSession({ headers: req.headers });
  const sessionId = sess?.session?.id;
  if (!sessionId) return null;
  const minLength = await loadSessionWorkspaceMinPasswordLength(db, sessionId);
  const check = checkPasswordMinLength(newPassword, minLength);
  return check.ok ? null : authPolicyResponse(check.error.message, 400);
}

async function checkResetPasswordPolicy(
  db: StrutDb,
  req: Request,
  body: Record<string, unknown> | null,
): Promise<Response | null> {
  if (!body) return null;
  const newPassword = readStringField(body, "newPassword");
  const token =
    readStringField(body, "token") ??
    new URL(req.url).searchParams.get("token");
  if (!(newPassword && token)) return null;
  const userId = await resolveResetPasswordUserId(db, token);
  if (!userId) return null;
  const minLength = await loadUserMaxMinPasswordLength(db, userId);
  const check = checkPasswordMinLength(newPassword, minLength);
  return check.ok ? null : authPolicyResponse(check.error.message, 400);
}

export async function rejectAuthPasswordPolicy(
  db: StrutDb,
  betterAuth: PasswordGateAuth | null,
  req: Request,
): Promise<Response | null> {
  if (req.method !== "POST") return null;
  const { pathname } = new URL(req.url);
  const body = await readJsonBody(req);
  if (pathname === SIGN_UP_PATH) return checkSignUpPolicy(db, body);
  if (pathname === CHANGE_PASSWORD_PATH) {
    return checkChangePasswordPolicy(db, betterAuth, req, body);
  }
  if (pathname === RESET_PASSWORD_PATH) {
    return checkResetPasswordPolicy(db, req, body);
  }
  return null;
}

export async function clearSignupPendingOnAuthFailure(
  req: Request,
  res: Response,
): Promise<Response> {
  if (!isAuthEmailSignUpPost(req) || res.status < 400 || res.status >= 500) {
    return res;
  }
  const body = await readJsonBody(req);
  const email = body ? readStringField(body, "email") : null;
  if (email?.trim()) takePendingSignupWorkspace(email);
  return res;
}
