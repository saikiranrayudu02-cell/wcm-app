import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { fetchVerifiedRecording } from "@/lib/omnidimension";

export const dynamic = "force-dynamic";

/**
 * Proxy route for OmniDimension call recordings.
 * Streams audio through verified OmniDimension destinations without buffering.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id } = await params;
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return NextResponse.json({ error: "Invalid recording ID" }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";

    const targetUrl = `https://omnidim.io/api/v1/recording/${id}${token ? `?token=${encodeURIComponent(token)}` : ""}`;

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
        { error: `Recording provider returned status ${res.status}` },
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
    console.error("Error proxying recording:", err);
    return NextResponse.json(
      { error: "Failed to stream audio recording." },
      { status: 500 }
    );
  }
}
