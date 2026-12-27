import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { formatDateIST } from "@/lib/date-ist";
import { dispatchWorkflowNotification } from "@/lib/notifications/notification-service";

export const dynamic = "force-dynamic";

async function runReminders(senderId: string) {
  const now = new Date();
  const todayIST = formatDateIST(now);
  const tomorrowDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowIST = formatDateIST(tomorrowDate);

  const upcomingMeetings = await prisma.meeting.findMany({
    where: {
      status: { notIn: ["COMPLETED", "CANCELLED"] },
      currentAssigneeId: { not: null },
      OR:[{meetingBooking:null},{meetingBooking:{status:{notIn:["ON_HOLD","CANCELLED","COMPLETED"]}}}],
      meetingDate: {
        gte: new Date(`${todayIST}T00:00:00.000+05:30`),
        lte: new Date(`${tomorrowIST}T23:59:59.999+05:30`),
      },
    },
    select: {
      id: true,
      referenceId: true,
      meetingDate: true,
      organizerName: true,
      district: true,
      state: true,
      currentAssigneeId: true,
    },
  });

  let dispatchedCount = 0;
  for (const m of upcomingMeetings) {
    if (!m.currentAssigneeId) continue;
    const dateIST = formatDateIST(m.meetingDate);
    const isToday = dateIST === todayIST;
    const eventType = isToday ? "MEETING_REMINDER_TODAY" : "MEETING_REMINDER_TOMORROW";
    const title = isToday
      ? `Upcoming Meeting Today: ${m.referenceId}`
      : `Meeting Scheduled Tomorrow: ${m.referenceId}`;
    const message = `${m.referenceId} (${m.organizerName} in ${m.district}, ${m.state}) is scheduled for ${dateIST}.`;

    const res = await dispatchWorkflowNotification({
      recipientIds: [m.currentAssigneeId],
      senderId,
      title,
      message,
      category: "REMINDERS",
      eventType,
      eventKey: `${eventType}_${m.id}_${dateIST}_${m.currentAssigneeId}`,
      meetingId: m.id,
      meetingReferenceId: m.referenceId,
    });
    dispatchedCount += res.createdIds.length;
  }

  return { checked: upcomingMeetings.length, dispatchedCount, todayIST, tomorrowIST };
}

export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization");
    let senderId = "";

    if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
      const admin = await prisma.user.findFirst({
        where: { role: "ADMIN", isActive: true },
        select: { id: true },
      });
      if (!admin) {
        return NextResponse.json({ error: "No active Admin user found for system sender" }, { status: 500 });
      }
      senderId = admin.id;
    } else {
      const authRes = await requireActiveSession(["ADMIN"]);
      if (!authRes.ok) return authRes.response;
      senderId = authRes.user.id;
    }

    const result = await runReminders(senderId);
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error("POST /api/notifications/reminders error:", err);
    return NextResponse.json({ error: "Failed to run meeting reminders" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer "+secret)
    return NextResponse.json({error:"Unauthorized"},{status:401});
  return POST(request);
}
