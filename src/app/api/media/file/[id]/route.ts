import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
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

    const safeFileName = (media.fileName || "file").replace(/"/g, "");

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": media.mimeType || "application/octet-stream",
        "Content-Length": String(bytes.length),
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("GET /api/media/file/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load media file" },
      { status: 500 }
    );
  }
}
