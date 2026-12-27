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

export function resolveAuthSecret(
  env: NodeJS.ProcessEnv = process.env
): string {
  const explicitSecret =
    env.BETTER_AUTH_SECRET || env.AUTH_SECRET || env.NEXTAUTH_SECRET;
  if (explicitSecret && explicitSecret.trim().length > 0) {
    return explicitSecret.trim();
  }

  const prod = env.NODE_ENV === "production";
  const building = env.NEXT_PHASE === "phase-production-build";
  if (!prod || building) {
    return "dev_local_only_secret_change_in_prod";
  }

  throw new Error(
    "FATAL: BETTER_AUTH_SECRET environment variable must be explicitly configured in production."
  );
}

const authSecret = resolveAuthSecret();

export function resolveTrustedOrigins(
  request?: Request,
  env: NodeJS.ProcessEnv = process.env
): string[] {
  const prod = env.NODE_ENV === "production";
  const trustedList = new Set<string>();

  const candidates = [
    env.BETTER_AUTH_URL || "",
    env.NEXT_PUBLIC_APP_URL || "",
    env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "",
    env.VERCEL_BRANCH_URL ? `https://${env.VERCEL_BRANCH_URL}` : "",
    env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "",
    // Capacitor Android / iOS WebView local origins
    "capacitor://localhost",
    "ionic://localhost",
    "http://localhost",
    "https://localhost",
    // Local development origins only outside production
    ...(!prod
      ? [
          defaultBaseURL,
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "http://localhost:3001",
          "http://127.0.0.1:3001",
        ]
      : []),
    // Explicit comma-separated allowlist if configured
    ...(env.BETTER_AUTH_TRUSTED_ORIGINS
      ? env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((s) => s.trim())
      : []),
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        trustedList.add(parsed.origin);
      } else if (parsed.protocol === "capacitor:" || parsed.protocol === "ionic:") {
        trustedList.add(`${parsed.protocol}//${parsed.host}`);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }

  // Allow exact same-host origin only if it matches the configured deployment host
  try {
    const origin = request?.headers?.get("origin");
    if (origin) {
      const originUrl = new URL(origin);
      const requestHost =
        request?.headers?.get("x-forwarded-host") ||
        request?.headers?.get("host") ||
        (request?.url ? new URL(request.url).host : "");
      if (requestHost && originUrl.host === requestHost && trustedList.has(originUrl.origin)) {
        trustedList.add(originUrl.origin);
      }
    }
  } catch {
    // Ignore invalid Origin headers
  }

  return Array.from(trustedList);
}

export const auth = betterAuth({
  baseURL: defaultBaseURL,
  secret: authSecret,
  session: { expiresIn: 30 * 86400, updateAge: 86400 },
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  // Distributed PostgreSQL rate limiting is enforced in src/app/api/auth/[...auth]/route.ts
  // (using trusted x-vercel-forwarded-for IP extraction and standard Retry-After headers).
  // Disabling Better Auth's process-local limiter prevents cross-user lockout when behind proxies.
  rateLimit: {
    enabled: false,
  },
  trustedOrigins: async (request?: Request) => resolveTrustedOrigins(request),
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
