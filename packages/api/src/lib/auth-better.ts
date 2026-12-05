import { type StrutDb, withSystemDb } from "@strut/db";
import * as schema from "@strut/db/schema";
import {
  appSettings,
  userRoles,
  user as userTable,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import {
  type BetterAuthSocialProviders,
  buildSocialProvidersFromEnv,
} from "../batteries/auth-extensions";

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
      enabled: true,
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
          before: async () => {
            await withSystemDb(db, async (tx) => {
              const rows = await tx
                .select({
                  allowPublicSignUp: appSettings.allowPublicSignUp,
                  status: workspaces.status,
                })
                .from(appSettings)
                .innerJoin(workspaces, eq(appSettings.id, workspaces.id));
              const open = rows.some(
                (r) => r.status === "active" && r.allowPublicSignUp,
              );
              if (!open) {
                throw new APIError("FORBIDDEN", {
                  message: "Public sign-up is currently disabled",
                });
              }
            });
          },
          after: async (createdUser) => {
            await withSystemDb(db, async (tx) => {
              const rows = await tx
                .select({
                  workspaceId: workspaces.id,
                  defaultSignupRoleId: appSettings.defaultSignupRoleId,
                  allowPublicSignUp: appSettings.allowPublicSignUp,
                  status: workspaces.status,
                })
                .from(appSettings)
                .innerJoin(workspaces, eq(appSettings.id, workspaces.id));
              const target =
                rows.find(
                  (r) => r.status === "active" && r.allowPublicSignUp,
                ) ?? rows[0];
              if (!target) return;
              await tx
                .insert(workspaceMembers)
                .values({
                  workspaceId: target.workspaceId,
                  userId: createdUser.id,
                  status: "active",
                })
                .onConflictDoNothing();
              await tx
                .insert(userRoles)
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
                .select({ status: userTable.status })
                .from(userTable)
                .where(eq(userTable.id, sess.userId));
              if (u?.status === "suspended") {
                throw new APIError("FORBIDDEN", {
                  message: "Your account has been suspended",
                });
              }
            });
          },
        },
      },
    },
  });
}

export type StrutBetterAuth = ReturnType<typeof createBetterAuth>;
