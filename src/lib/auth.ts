import crypto from "crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { username } from "better-auth/plugins";
import { prisma } from "./prisma";
import bcrypt from "bcrypt";

const defaultBaseURL =
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

const isProd = process.env.NODE_ENV === "production";
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

function resolveAuthSecret(): string | undefined {
  const explicitSecret =
    process.env.BETTER_AUTH_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (explicitSecret) return explicitSecret;

  if (!isProd || isBuildPhase) {
    return "dev_local_only_secret_change_in_prod";
  }

  // Fallback derived from private DATABASE_URL so production deployments don't crash
  // if BETTER_AUTH_SECRET wasn't configured yet in hosting environment variables.
  if (process.env.DATABASE_URL) {
    console.warn(
      "[auth] BETTER_AUTH_SECRET is not set; using secret derived from DATABASE_URL. Set BETTER_AUTH_SECRET in your environment variables."
    );
    return crypto
      .createHmac("sha256", "wcm-better-auth-fallback")
      .update(process.env.DATABASE_URL)
      .digest("hex");
  }

  throw new Error(
    "FATAL: BETTER_AUTH_SECRET (or DATABASE_URL) environment variable must be set in production."
  );
}

const authSecret = resolveAuthSecret();

export const auth = betterAuth({
  baseURL: defaultBaseURL,
  secret: authSecret,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  trustedOrigins: async (request?: Request) => {
    const trustedList = new Set<string>([
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3001",
      "http://127.0.0.1:3001",
      defaultBaseURL,
      process.env.BETTER_AUTH_URL || "",
      process.env.NEXT_PUBLIC_APP_URL || "",
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
      process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : "",
      process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "",
    ].filter(Boolean));

    // Allow legitimate preview deployments on vercel.app, same-origin host, or local dev
    try {
      const origin = request?.headers?.get("origin");
      if (origin) {
        const originUrl = new URL(origin);
        const requestHost =
          request?.headers?.get("x-forwarded-host") ||
          request?.headers?.get("host") ||
          (request?.url ? new URL(request.url).host : "");
        const isSameHost = Boolean(requestHost && originUrl.host === requestHost);
        const isLocal = originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1";
        const isProjectVercel =
          originUrl.hostname.endsWith(".vercel.app") &&
          (originUrl.hostname.startsWith("wcm-app") ||
           originUrl.hostname.startsWith("wcm-outreach") ||
           originUrl.hostname.startsWith("wcm_outreach") ||
           (process.env.VERCEL_PROJECT_PRODUCTION_URL && originUrl.hostname.includes(process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(".vercel.app", ""))));

        if (isSameHost || isLocal || isProjectVercel) {
          trustedList.add(origin);
        }
      }
    } catch {}

    return Array.from(trustedList);
  },
  emailAndPassword: {
    enabled: true,
    password: {
      hash: async (password: string) => {
        return await bcrypt.hash(password, 10);
      },
      verify: async ({ hash, password }) => {
        return await bcrypt.compare(password, hash);
      },
    },
  },
  plugins: [username()],
  user: {
    modelName: "User",
    additionalFields: {
      role: {
        type: "string",
      },
      state: {
        type: "string",
      },
      part: {
        type: "string",
      },
      zone: {
        type: "string",
      },
      isActive: {
        type: "boolean",
      },
    }
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const dbUser = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isActive: true },
          });
          if (!dbUser || !dbUser.isActive) {
            return false;
          }
          return { data: session };
        },
      },
    },
  },
});
export type Auth = typeof auth;
