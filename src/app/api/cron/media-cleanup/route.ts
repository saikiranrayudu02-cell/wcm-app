import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { mediaInventory } from "@/lib/media-inventory";

export const dynamic = "force-dynamic";

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!authHeader) return false;
  const a = crypto.createHash("sha256").update(authHeader).digest();
  const b = crypto.createHash("sha256").update(cronSecret).digest();
  return crypto.timingSafeEqual(a, b);
}

async function handleCleanup(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dryRun = searchParams.get("dryRun") === "true";
    const rawRetention = Number(searchParams.get("retentionHours") || "168");
    const retentionHours = Number.isFinite(rawRetention) ? rawRetention : 168;

    if (!isAuthorizedCron(request)) {
      const authRes = await requireActiveSession(["ADMIN"]);
      if (!authRes.ok) return authRes.response;
    }
    if (!dryRun) return NextResponse.json({error:"Permanent cleanup disabled. Use dryRun=true."},{status:409});
    const summary = await mediaInventory(retentionHours);
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    console.error(`${request.method} /api/cron/media-cleanup error:`, err);
    return NextResponse.json(
      { error: "Media cleanup failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCleanup(request);
}

export async function POST(request: Request) {
  return handleCleanup(request);
}
