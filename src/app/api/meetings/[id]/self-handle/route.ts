import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function POST() {
  const authRes = await requireActiveSession();
  if (!authRes.ok) return authRes.response;

  return NextResponse.json(
    {
      error:
        "Self-handling meetings is disabled. Leaders must forward meetings to an authorized Coordinator.",
      code: "SELF_HANDLE_DISABLED",
    },
    { status: 403 }
  );
}
