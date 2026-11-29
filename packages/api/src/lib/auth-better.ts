import type { StrutDb } from "@strut/db";
import * as schema from "@strut/db/schema";
import { appSettings, userRoles, user as userTable } from "@strut/db/schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";

export function createBetterAuth(
  db: StrutDb,
  secret: string,
  baseUrl: string,
  webOrigin: string,
) {
  return betterAuth({
    secret,
    baseURL: baseUrl,
    trustedOrigins: [webOrigin],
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
            const [s] = await db
              .select()
              .from(appSettings)
              .where(eq(appSettings.id, "default"));
            if (s && !s.allowPublicSignUp) {
              throw new APIError("FORBIDDEN", {
                message: "Public sign-up is currently disabled",
              });
            }
          },
          after: async (createdUser) => {
            const [s] = await db
              .select()
              .from(appSettings)
              .where(eq(appSettings.id, "default"));
            const roleId = s?.defaultSignupRoleId ?? "role_member";
            await db
              .insert(userRoles)
              .values({ userId: createdUser.id, roleId })
              .onConflictDoNothing();
          },
        },
      },
      session: {
        create: {
          before: async (sess) => {
            const [u] = await db
              .select({ status: userTable.status })
              .from(userTable)
              .where(eq(userTable.id, sess.userId));
            if (u?.status === "suspended") {
              throw new APIError("FORBIDDEN", {
                message: "Your account has been suspended",
              });
            }
          },
        },
      },
    },
  });
}

export type StrutBetterAuth = ReturnType<typeof createBetterAuth>;
