import { type StrutDb, withSystemDb } from "@strut/db";
import * as schema from "@strut/db/schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import {
  type BetterAuthSocialProviders,
  buildSocialProvidersFromEnv,
} from "../batteries/auth-extensions";
import {
  loadUserSessionTtlHours,
  PUBLIC_SIGNUP_DISABLED_MESSAGE,
  peekPendingSignupWorkspace,
  sessionExpiresAtFromTtlHours,
  takePendingSignupWorkspace,
} from "./workspace-security-policy";

export function createBetterAuth(
  db: StrutDb,
  secret: string,
  baseUrl: string,
  webOrigin: string,
  socialProviders?: BetterAuthSocialProviders,
) {
  const resolvedSocial =
    socialProviders ?? buildSocialProvidersFromEnv(process.env);
  return betterAuth({
    secret,
    baseURL: baseUrl,
    trustedOrigins: [webOrigin],
    ...(resolvedSocial ? { socialProviders: resolvedSocial } : {}),
    user: {
      additionalFields: {
        isPlatformAdmin: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    session: {
      additionalFields: {
        activeWorkspaceId: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    rateLimit: {
      enabled: process.env.NODE_ENV !== "test",
      window: 60,
      max: 30,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 5 },
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
    },
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      password: {
        hash: (password) =>
          Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 }),
        verify: ({ hash, password }) => Bun.password.verify(password, hash),
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const email = typeof user.email === "string" ? user.email : "";
            const target = email
              ? peekPendingSignupWorkspace(email)
              : undefined;
            if (!target) {
              throw new APIError("FORBIDDEN", {
                message: PUBLIC_SIGNUP_DISABLED_MESSAGE,
              });
            }
          },
          after: async (createdUser) => {
            const email = createdUser.email;
            const target = email
              ? takePendingSignupWorkspace(email)
              : undefined;
            if (!target) {
              throw new APIError("INTERNAL_SERVER_ERROR", {
                message: "Sign-up could not attach workspace membership",
              });
            }
            await withSystemDb(db, async (tx) => {
              await tx
                .insert(schema.workspaceMembers)
                .values({
                  workspaceId: target.workspaceId,
                  userId: createdUser.id,
                  status: "active",
                })
                .onConflictDoNothing();
              await tx
                .insert(schema.userRoles)
                .values({
                  workspaceId: target.workspaceId,
                  userId: createdUser.id,
                  roleId: target.defaultSignupRoleId,
                })
                .onConflictDoNothing();
            });
          },
        },
      },
      session: {
        create: {
          before: async (sess) => {
            await withSystemDb(db, async (tx) => {
              const [u] = await tx
                .select({ status: schema.user.status })
                .from(schema.user)
                .where(eq(schema.user.id, sess.userId));
              if (u?.status === "suspended") {
                throw new APIError("FORBIDDEN", {
                  message: "Your account has been suspended",
                });
              }
            });
            const ttlHours = await loadUserSessionTtlHours(db, sess.userId);
            return {
              data: { expiresAt: sessionExpiresAtFromTtlHours(ttlHours) },
            };
          },
        },
      },
    },
  });
}

export type StrutBetterAuth = ReturnType<typeof createBetterAuth>;
