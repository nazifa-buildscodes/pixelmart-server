import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { env } from "./env.js";

export function createAuth(db) {
  const isProd = env.NODE_ENV === "production";
  const origins = [env.CLIENT_URL, "http://localhost:3000"].filter(Boolean);

  return betterAuth({
    database: mongodbAdapter(db),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: origins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false, // Disabled per assignment guideline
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
        status: { type: "string", defaultValue: "active", input: false },
        phone: { type: "string", defaultValue: "" },
        bio: { type: "string", defaultValue: "" },
        isVerifiedSeller: { type: "boolean", defaultValue: false, input: false },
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
