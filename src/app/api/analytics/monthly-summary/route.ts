import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { computeEnterpriseAnalytics, parseAnalyticsFiltersFromUrl } from "@/lib/analytics-engine";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["STATE_LEADER", "ZONE_LEADER", "ADMIN", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;

    const parsed = parseAnalyticsFiltersFromUrl(request.url);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const payload = await computeEnterpriseAnalytics(authRes.user, parsed.filters);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("Analytics monthly summary failed:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
