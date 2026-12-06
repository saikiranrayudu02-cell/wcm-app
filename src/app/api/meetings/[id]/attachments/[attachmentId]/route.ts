import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string; attachmentId: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { role, id: userId, state: userState } = authRes.user;
    const { id: meetingId, attachmentId } = await props.params;

    const attachment = await (prisma as any).meetingAttachment.findFirst({
      where: {
        id: attachmentId,
        meeting: {
          OR: [{ id: meetingId }, { referenceId: meetingId }],
        },
      },
      include: {
        meeting: {
          select: {
            id: true,
            state: true,
            currentAssigneeId: true,
            originalLeaderId: true,
          },
        },
      },
    });

    if (!attachment || !attachment.meeting) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    const m = attachment.meeting;
    let authorized = false;
    if (role === "ADMIN") authorized = true;
    else if (role === "STATE_LEADER") {
      authorized =
        m.currentAssigneeId === userId ||
        m.originalLeaderId === userId ||
        Boolean(userState && m.state?.toLowerCase() === userState.toLowerCase());
    } else if (role === "ZONE_LEADER") {
      authorized = m.currentAssigneeId === userId || m.originalLeaderId === userId;
    } else if (role === "COORDINATOR") {
      authorized = m.currentAssigneeId === userId;
    }

    if (!authorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const stored = await (prisma as any).storedMedia.findUnique({
      where: { storagePath: attachment.storagePath },
      select: { data: true, mimeType: true, fileName: true },
    });

    if (!stored || !stored.data) {
      return NextResponse.json({ error: "Attachment file content not found" }, { status: 404 });
    }

    const bytes = Buffer.isBuffer(stored.data) ? stored.data : Buffer.from(stored.data);
    const { searchParams } = new URL(request.url);
    const download = searchParams.get("download") === "1";
    const rawName = (attachment.fileName || "document").replace(/[\r\n"]/g, "");
    const asciiFallback = rawName.replace(/[^\x20-\x7E]/g, "_") || "document";
    const encodedName = encodeURIComponent(rawName);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": stored.mimeType || attachment.mimeType || "application/octet-stream",
        "Content-Length": String(bytes.length),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("GET /api/meetings/[id]/attachments/[attachmentId] error:", err);
    return NextResponse.json({ error: "Failed to load attachment" }, { status: 500 });
  }
}
