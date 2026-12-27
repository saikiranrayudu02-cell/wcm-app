import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  resolveRecordingUrl,
  fetchVerifiedRecording,
} from "@/lib/omnidimension";

export const dynamic = "force-dynamic";

/**
 * Streams call audio recording by CallAttempt ID or Provider Call ID.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;

    // Search by CallAttempt.id or providerCallId
    const attempt = await (prisma as any).callAttempt.findFirst({
      where: {
        OR: [{ id }, { providerCallId: id }],
      },
      select: {
        id: true,
        providerCallId: true,
        recordingUrl: true,
        status: true,
      },
    });

    let targetUrl: string | null = null;
    if (attempt?.recordingUrl) {
      targetUrl = resolveRecordingUrl(attempt.recordingUrl);
    } else if (attempt?.providerCallId) {
      targetUrl = `https://omnidim.io/api/v1/recording/${attempt.providerCallId}`;
    } else {
      if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
        return NextResponse.json({ error: "Invalid recording ID" }, { status: 400 });
      }
      targetUrl = `https://omnidim.io/api/v1/recording/${id}`;
    }

    if (!targetUrl) {
      return NextResponse.json(
        { error: "Recording URL not found for this call." },
        { status: 404 }
      );
    }

    let res: Response;
    try {
      res = await fetchVerifiedRecording(targetUrl);
    } catch (err: any) {
      if (
        err?.message === "UNSAFE_RECORDING_DESTINATION" ||
        err?.message === "UNSAFE_RECORDING_REDIRECT"
      ) {
        return NextResponse.json(
          { error: "Blocked unsafe recording destination" },
          { status: 403 }
        );
      }
      throw err;
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: `Provider returned status ${res.status}` },
        { status: res.status }
      );
    }

    const contentType = res.headers.get("content-type") || "audio/mpeg";
    const contentLength = res.headers.get("content-length");

    const responseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    };

    if (contentLength) {
      responseHeaders["Content-Length"] = contentLength;
    }

    return new NextResponse(res.body, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err: any) {
    console.error("Error streaming call recording:", err);
    return NextResponse.json(
      { error: "Failed to stream audio recording." },
      { status: 500 }
    );
  }
}
