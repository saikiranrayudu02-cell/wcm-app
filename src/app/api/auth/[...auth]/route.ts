import { NextResponse } from "next/server";
import { auth, resolveTrustedOrigins } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import {
  checkRateLimit,
  getTrustedRateLimitKey,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

const handler = toNextJsHandler(auth.handler);

export const GET = handler.GET;

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname;
  const origin = request.headers.get("origin");

  // Enforce explicit Origin allowlist even on cookieless auth POSTs (closes Better Auth gap)
  if (origin) {
    const trusted = resolveTrustedOrigins(request);
    if (!trusted.includes(origin)) {
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    }
  }

  const isSensitiveAuthAction =
    pathname.includes("/sign-in") ||
    pathname.includes("/sign-up") ||
    pathname.includes("/forget-password") ||
    pathname.includes("/reset-password") ||
    pathname.includes("/change-password");

  if (isSensitiveAuthAction) {
    const key = getTrustedRateLimitKey(request);
    const rl = await checkRateLimit(key, {
      namespace: "auth-post",
      max: 20,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl,
        `Too many authentication attempts. Please try again in ${rl.retryAfterSeconds}s.`
      );
    }
  }

  return handler.POST(request);
}
