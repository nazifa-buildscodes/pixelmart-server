import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { env } from "./env.js";

export function createAuth(db) {
  const isProd = env.NODE_ENV === "production";
  const origins = [
    ...new Set([
      ...env.CLIENT_URL.split(",").map((u) => u.trim().replace(/\/+$/, "")).filter(Boolean),
      "http://localhost:3000",
    ]),
  ];

  return betterAuth({
    database: mongodbAdapter(db),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL.replace(/\/+$/, ""),
    trustedOrigins: origins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false, // Disabled per assignment guideline
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        allowDifferentEmails: false,
      },
    },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          }
        : {},
    user: {
      additionalFields: {
        role: { type: "string", defaultValue: "buyer", input: false },
        roleLocked: { type: "boolean", defaultValue: false, input: false },
        status: { type: "string", defaultValue: "active", input: false },
        phone: { type: "string", defaultValue: "" },
        bio: { type: "string", defaultValue: "" },
        isVerifiedSeller: { type: "boolean", defaultValue: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              role: ["buyer", "seller"].includes(user.role) ? user.role : "buyer",
              roleLocked: Boolean(user.roleLocked),
              status: "active",
            },
          }),
        },
      },
    },
    advanced: {
      defaultCookieAttributes: {
        sameSite: isProd ? "none" : "lax",
        secure: isProd,
        httpOnly: true,
      },
    },
  });
}
