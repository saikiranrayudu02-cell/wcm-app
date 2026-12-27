import { prisma } from "@/lib/prisma";

export const BUCKET_NAME = "wcm-media";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
];

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/quicktime", // .mov
  "video/webm",
];

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  ...ALLOWED_IMAGE_MIME_TYPES,
];

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export interface MediaUploadValidation {
  valid: boolean;
  error?: string;
  mediaType?: "IMAGE" | "VIDEO" | "DOCUMENT";
}

export function validateMediaUpload(
  fileName: string,
  mimeType: string,
  fileSize: number,
  expectedKind: "IMAGE" | "VIDEO" | "DOCUMENT"
): MediaUploadValidation {
  const cleanMime = (mimeType || "").toLowerCase();
  const ext = fileName.split(".").pop()?.toLowerCase() || "";

  if (expectedKind === "IMAGE") {
    const isImageMime = ALLOWED_IMAGE_MIME_TYPES.includes(cleanMime);
    const isImageExt = ["jpg", "jpeg", "png", "webp"].includes(ext);
    if (!isImageMime && !isImageExt) {
      return {
        valid: false,
        error: "Invalid image format. Supported formats: JPG, JPEG, PNG, WEBP.",
      };
    }
    if (fileSize > MAX_IMAGE_SIZE_BYTES) {
      return {
        valid: false,
        error: `Image size exceeds the 10MB limit (File is ${(fileSize / (1024 * 1024)).toFixed(1)}MB).`,
      };
    }
    return { valid: true, mediaType: "IMAGE" };
  }

  if (expectedKind === "VIDEO") {
    const isVideoMime = ALLOWED_VIDEO_MIME_TYPES.includes(cleanMime);
    const isVideoExt = ["mp4", "mov", "webm"].includes(ext);
    if (!isVideoMime && !isVideoExt) {
      return {
        valid: false,
        error: "Invalid video format. Supported formats: MP4, MOV, WEBM.",
      };
    }
    if (fileSize > MAX_VIDEO_SIZE_BYTES) {
      return {
        valid: false,
        error: `Video size exceeds the 50MB storage limit (File is ${(fileSize / (1024 * 1024)).toFixed(1)}MB).`,
      };
    }
    return { valid: true, mediaType: "VIDEO" };
  }

  if (expectedKind === "DOCUMENT") {
    const isDocMime = ALLOWED_DOCUMENT_MIME_TYPES.includes(cleanMime);
    const isDocExt = ["pdf", "doc", "docx", "txt", "jpg", "jpeg", "png", "webp"].includes(ext);
    if (!isDocMime && !isDocExt) {
      return {
        valid: false,
        error: "Invalid document format. Supported: PDF, DOC, DOCX, TXT, JPG, PNG, WEBP.",
      };
    }
    if (fileSize > MAX_DOCUMENT_SIZE_BYTES) {
      return {
        valid: false,
        error: `Document size exceeds the 10MB limit (File is ${(fileSize / (1024 * 1024)).toFixed(1)}MB).`,
      };
    }
    return { valid: true, mediaType: "DOCUMENT" };
  }

  return { valid: false, error: "Unsupported media category" };
}

export async function uploadToStorage(
  buffer: Buffer | Uint8Array,
  storagePath: string,
  contentType: string,
  fileName?: string
): Promise<{ path: string; publicUrl: string }> {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const resolvedFileName =
    fileName || storagePath.split("/").pop() || "upload-file";

  const saved = await (prisma as any).storedMedia.create({
    data: {
      storagePath,
      fileName: resolvedFileName,
      mimeType: contentType || "application/octet-stream",
      fileSize: bytes.length,
      data: bytes,
    },
    select: {
      id: true,
      storagePath: true,
    },
  });

  return {
    path: saved.storagePath,
    publicUrl: `/api/media/file/${saved.id}`,
  };
}

export function resolveMediaMimeType(
  mimeType: string | null | undefined,
  fileName: string | null | undefined
): string {
  const clean = (mimeType || "").trim().toLowerCase();
  if (clean && clean !== "application/octet-stream") {
    return clean;
  }
  const ext = (fileName || "").split(".").pop()?.toLowerCase() || "";
  switch (ext) {
    case "mp4":
    case "m4v":
      return "video/mp4";
    case "mov":
      return "video/quicktime";
    case "webm":
      return "video/webm";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "pdf":
      return "application/pdf";
    case "doc":
      return "application/msword";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "txt":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}

export async function deleteFromStorage(storagePath: string): Promise<boolean> {
  try {
    const res = await prisma.storedMedia.deleteMany({
      where: { storagePath },
    });
    return res.count > 0;
  } catch (err) {
    console.warn("deleteFromStorage failed:", err);
    return false;
  }
}

export async function buildRangeMediaResponse(
  request: Request,
  media: {id:string; fileSize:number},
  options: {
    fileName?: string | null;
    mimeType?: string | null;
    download?: boolean;
    cacheControl?: string;
  }
): Promise<Response> {
  const rawFileName = (options.fileName || "file").replace(/[\r\n"]/g, "");
  const asciiFallback = rawFileName.replace(/[^\x20-\x7E]/g, "_") || "file";
  const encodedFileName = encodeURIComponent(rawFileName);
  const contentType = resolveMediaMimeType(options.mimeType, options.fileName);
  const disposition = `${options.download ? "attachment" : "inline"}; filename="${asciiFallback}"; filename*=UTF-8''${encodedFileName}`;
  const cacheControl = options.cacheControl || "private, no-store";
  const total = media.fileSize;
  const read = async (start: number, end: number) => {
    const [row] = await prisma.$queryRaw<{chunk:Buffer}[]>`
      SELECT substring(data FROM ${start+1}::int FOR ${end-start}::int) AS chunk
      FROM stored_media WHERE id = ${media.id}`;
    if (!row || row.chunk.length !== end-start) throw new Error("Incomplete media");
    return new Uint8Array(row.chunk);
  };

  const baseHeaders: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Content-Disposition": disposition,
    "Cache-Control": cacheControl,
  };

  const rangeHeader = request.headers.get("range");
  if (rangeHeader && total > 0) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
      });
    }

    const startStr = match[1];
    const endStr = match[2];
    let start: number;
    let end: number;

    if (startStr === "" && endStr !== "") {
      const suffixLen = parseInt(endStr, 10);
      if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
        return new Response(null, {
          status: 416,
          headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
        });
      }
      start = Math.max(0, total - suffixLen);
      end = total - 1;
    } else if (startStr !== "") {
      start = parseInt(startStr, 10);
      end = endStr !== "" ? parseInt(endStr, 10) : total - 1;
    } else {
      return new Response(null, {
        status: 416,
        headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
      });
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) {
      return new Response(null, {
        status: 416,
        headers: { ...baseHeaders, "Content-Range": `bytes */${total}` },
      });
    }

    end = Math.min(end, total - 1);
    const chunk = await read(start, end + 1);
    return new Response(chunk, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(chunk.length),
      },
    });
  }

  return new Response(await read(0,total), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}
