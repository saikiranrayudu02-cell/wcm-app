import { NextResponse } from "next/server";
import { requireActiveSession, canUserAccessReport } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  validateMediaUpload,
  uploadToStorage,
  deleteFromStorage,
  resolveMediaMimeType,
} from "@/lib/storage";
import { isStoragePathReferenced } from "@/lib/media-auth";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export const maxDuration = 60; // Allow 60s for video uploads

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const rl = await checkRateLimit(`user:${user.id}`, {
      namespace: "media-upload",
      max: 60,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl);
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const category = formData.get("category") as string | null;
    const recordId = (formData.get("recordId") as string) || "draft";

    if (recordId !== "draft") {
      const report = await prisma.meetingReport.findUnique({
        where: { id: recordId },
        include: {
          leader: {
            select: {
              state: true,
              zone: true,
              stateId: true,
              zoneId: true,
              parentZonalLeaderId: true,
            },
          },
          verificationSheet: { select: { state: true, zone: true } },
        },
      });
      if (!report) {
        return NextResponse.json({ error: "Target report not found" }, { status: 404 });
      }
      if (!canUserAccessReport(user, report)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (
      !category ||
      !["VERIFICATION_IMAGE", "EVALUATION_IMAGE", "EVALUATION_VIDEO", "MEETING_ATTACHMENT"].includes(
        category
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid media category. Must be VERIFICATION_IMAGE, EVALUATION_IMAGE, EVALUATION_VIDEO, or MEETING_ATTACHMENT",
        },
        { status: 400 }
      );
    }

    if (category === "MEETING_ATTACHMENT" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only Administrators can attach meeting documents" },
        { status: 403 }
      );
    }

    const expectedKind =
      category === "EVALUATION_VIDEO"
        ? "VIDEO"
        : category === "MEETING_ATTACHMENT"
        ? "DOCUMENT"
        : "IMAGE";
    const validation = validateMediaUpload(file.name, file.type, file.size, expectedKind);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    let folder = "verification-images";
    if (category === "EVALUATION_IMAGE") folder = "evaluation-images";
    if (category === "EVALUATION_VIDEO") folder = "evaluation-videos";
    if (category === "MEETING_ATTACHMENT") folder = "meeting-attachments";

    const sanitizedRecordId = recordId === "draft"
      ? `draft_${user.id}`
      : recordId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeBaseName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueFileName = `${crypto.randomUUID()}_${safeBaseName}`;
    const storagePath = `${folder}/${sanitizedRecordId}/${uniqueFileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const resolvedMime = resolveMediaMimeType(file.type, file.name);
    const { path, publicUrl } = await uploadToStorage(
      buffer,
      storagePath,
      resolvedMime,
      file.name
    );

    return NextResponse.json({
      success: true,
      media: {
        fileName: file.name,
        storagePath: path,
        fileUrl: publicUrl,
        fileSize: file.size,
        mimeType:
          resolvedMime !== "application/octet-stream"
            ? resolvedMime
            : expectedKind === "VIDEO"
            ? "video/mp4"
            : expectedKind === "DOCUMENT"
            ? "application/octet-stream"
            : "image/jpeg",
        mediaType: validation.mediaType,
      },
    });
  } catch (err: any) {
    console.error("POST /api/media/upload error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to upload media file" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { storagePath } = await request.json();
    if (!storagePath || typeof storagePath !== "string") {
      return NextResponse.json({ error: "storagePath is required" }, { status: 400 });
    }

    if (storagePath.includes("..")) {
      return NextResponse.json({ error: "Invalid storagePath" }, { status: 400 });
    }

    if (user.role !== "ADMIN") {
      const isUserDraft = storagePath.includes(`/draft_${user.id}/`);
      if (!isUserDraft) {
        const vMedia = await (prisma as any).verificationMedia.findFirst({
          where: { storagePath },
          include: {
            verificationSheet: {
              include: { meetingReport: { select: { leaderId: true } } },
            },
          },
        });
        const eMedia = !vMedia
          ? await (prisma as any).evaluationMedia.findFirst({
              where: { storagePath },
              include: {
                afterMeetingReport: {
                  include: { meetingReport: { select: { leaderId: true } } },
                },
              },
            })
          : null;

        const ownerId =
          vMedia?.verificationSheet?.meetingReport?.leaderId ||
          eMedia?.afterMeetingReport?.meetingReport?.leaderId;

        if (!ownerId || ownerId !== user.id) {
          return NextResponse.json(
            { error: "Forbidden: You are not authorized to delete this media file" },
            { status: 403 }
          );
        }
      }
    }

    // Never delete a stored file that is still referenced by saved report or meeting records
    const stillReferenced = await isStoragePathReferenced(storagePath);
    if (stillReferenced) {
      return NextResponse.json(
        { error: "Cannot delete media while still referenced by saved records" },
        { status: 409 }
      );
    }

    const deleted = await deleteFromStorage(storagePath);
    return NextResponse.json({ success: deleted });
  } catch (err: any) {
    console.error("DELETE /api/media/upload error:", err);
    return NextResponse.json({ error: "Failed to delete media from storage" }, { status: 500 });
  }
}

