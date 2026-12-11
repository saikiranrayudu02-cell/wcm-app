import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { buildRangeMediaResponse } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { id } = await props.params;
    if (!id) {
      return NextResponse.json({ error: "Media ID is required" }, { status: 400 });
    }

    const media = await (prisma as any).storedMedia.findUnique({
      where: { id },
      select: {
        fileName: true,
        mimeType: true,
        fileSize: true,
        data: true,
      },
    });

    if (!media || !media.data) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }

    const bytes = Buffer.isBuffer(media.data)
      ? media.data
      : Buffer.from(media.data);

    return buildRangeMediaResponse(request, bytes, {
      fileName: media.fileName,
      mimeType: media.mimeType,
      cacheControl: "private, max-age=31536000, immutable",
    });
  } catch (err) {
    console.error("GET /api/media/file/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load media file" },
      { status: 500 }
    );
  }
}
