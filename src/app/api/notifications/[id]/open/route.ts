import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;
    const { id } = await props.params;

    const notif = await prisma.notification.findUnique({
      where: { id },
      select: { id: true, recipientId: true },
    });

    if (!notif) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 });
    }
    if (notif.recipientId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.notification.update({
      where: { id },
      data: {
        read: true,
        openedAt: new Date(),
        deliveryStatus: "OPENED",
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST /api/notifications/[id]/open error:", err);
    return NextResponse.json({ error: "Failed to record notification open" }, { status: 500 });
  }
}
