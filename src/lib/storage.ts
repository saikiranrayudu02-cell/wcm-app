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

  const saved = await (prisma as any).storedMedia.upsert({
    where: { storagePath },
    create: {
      storagePath,
      fileName: resolvedFileName,
      mimeType: contentType || "application/octet-stream",
      fileSize: bytes.length,
      data: bytes,
    },
    update: {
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

export async function deleteFromStorage(storagePath: string): Promise<boolean> {
  try {
    await (prisma as any).storedMedia.deleteMany({
      where: { storagePath },
    });
    return true;
  } catch (err) {
    console.warn("Neon DB media deletion warning:", err);
    return false;
  }
}
