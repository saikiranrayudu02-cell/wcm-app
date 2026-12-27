import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { authorizeStoredMediaAccess } from "@/lib/media-auth";
import { buildRangeMediaResponse, resolveMediaMimeType } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function HEAD(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return new NextResponse(null, { status: authRes.response.status });

    const { id } = await props.params;
    if (!id) return new NextResponse(null, { status: 400 });

    const media = await (prisma as any).storedMedia.findUnique({
      where: { id },
      select: {
        id: true,
        storagePath: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
      },
    });

    if (!media) return new NextResponse(null, { status: 404 });

    const authz = await authorizeStoredMediaAccess(authRes.user, {
      id: media.id,
      storagePath: media.storagePath,
    });
    if (!authz.allowed) return new NextResponse(null, { status: 403 });

    const contentType = resolveMediaMimeType(media.mimeType, media.fileName);
    return new NextResponse(null, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(media.fileSize || 0),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("HEAD /api/media/file/[id] error:", err);
    return new NextResponse(null, { status: 500 });
  }
}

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

    const meta = await (prisma as any).storedMedia.findUnique({
      where: { id },
      select: {
        id: true,
        storagePath: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
      },
    });

    if (!meta) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }

    const authz = await authorizeStoredMediaAccess(authRes.user, {
      id: meta.id,
      storagePath: meta.storagePath,
    });
    if (!authz.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return await buildRangeMediaResponse(request, meta, {
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      cacheControl: "private, no-store, max-age=0",
    });
  } catch (err) {
    console.error("GET /api/media/file/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load media file" },
      { status: 500 }
    );
  }
}
