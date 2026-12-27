import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { z } from "zod";
import { dispatchWorkflowNotification } from "@/lib/notifications/notification-service";

export const dynamic = "force-dynamic";

const reviewConfirmationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  adminFeedback: z.string().max(1000).optional(),
});

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER"]);
    if (!authRes.ok) return authRes.response;
    const session = { user: authRes.user };
    const userRole = authRes.user.role;

    const { id } = await props.params;

    const body = await request.json();
    const validatedData = reviewConfirmationSchema.parse(body);

    // Find the confirmation request
    const existing = await prisma.meetingConfirmation.findUnique({
      where: { id },
      include: {
        leader: true,
      }
    });

    if (!existing) {
      return NextResponse.json({ error: "Confirmation request not found" }, { status: 404 });
    }

    if (userRole === "STATE_LEADER") {
      if (!session.user.state || !existing.leader.state || existing.leader.state !== session.user.state) {
        return NextResponse.json({ error: "Forbidden: Coordinator belongs to another state" }, { status: 403 });
      }
    } else if (userRole === "ZONE_LEADER") {
      if (!session.user.zone || !existing.leader.zone || existing.leader.zone !== session.user.zone) {
        return NextResponse.json({ error: "Forbidden: Coordinator belongs to another zone" }, { status: 403 });
      }
    }

    // Update DB
    const updated = await prisma.meetingConfirmation.update({
      where: { id, status: "PENDING" },
      data: {
        status: validatedData.status,
        adminFeedback: validatedData.adminFeedback || null,
      },
    });

    // Create an automatic persistent + push notification for the leader
    await dispatchWorkflowNotification({
      recipientIds: [updated.leaderId],
      senderId: session.user.id,
      title: `Meeting Proposal ${validatedData.status === "APPROVED" ? "APPROVED" : "REJECTED"}`,
      message: `Your meeting proposal for "${updated.meetingDates}" at "${updated.location}" has been ${validatedData.status === "APPROVED" ? "approved" : "rejected"}.${validatedData.adminFeedback ? ` Comments: "${validatedData.adminFeedback}"` : ""}`,
      category: "APPROVALS",
      eventType: validatedData.status === "APPROVED" ? "CONFIRMATION_APPROVED" : "CONFIRMATION_REJECTED",
      eventKey: `CONFIRMATION_${updated.id}_${validatedData.status}`,
      targetUrl: "/coordinator/confirmations",
    });

    return NextResponse.json({
      message: `Meeting request ${validatedData.status.toLowerCase()} successfully`,
      confirmation: updated,
    });
  } catch (err) {
    if ((err as any)?.code === "P2025") return NextResponse.json({error:"Already reviewed"}, {status:409});
    console.error("PUT /api/confirmations/[id] error:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Validation Error", details: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
