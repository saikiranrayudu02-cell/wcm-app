import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const currentUser = authRes.user;

    const { id } = await props.params;

    if (id === "all") {
      // Mark all notifications for this user as read
      await prisma.notification.updateMany({
        where: {
          recipientId: currentUser.id,
          read: false,
        },
        data: {
          read: true,
        },
      });

      return NextResponse.json({ message: "All notifications marked as read" });
    }

    // Find notification
    const notification = await prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 });
    }

    // Verify recipient
    if (notification.recipientId !== currentUser.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Update to read
    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true },
    });

    return NextResponse.json({
      message: "Notification marked as read",
      notification: updated,
    });
  } catch (err) {
    console.error("POST /api/notifications/[id]/read error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
