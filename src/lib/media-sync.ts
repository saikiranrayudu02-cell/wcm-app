import { prisma } from "@/lib/prisma";



export interface MediaItemInput {
  id?: string;
  fileName: string;
  storagePath: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  mediaType?: "IMAGE" | "VIDEO";
}

export interface MediaSyncResult {
  removedStoragePaths: string[];
}

/**
 * Synchronizes VerificationMedia rows inside the caller's DB transaction.
 * Does NOT perform external storage deletion inside the transaction; returns
 * removedStoragePaths for recovery auditing. Keep the underlying bytes.
 */
export async function syncVerificationMedia(
  verificationSheetId: string,
  mediaList: MediaItemInput[] = [],
  db: any = prisma
): Promise<MediaSyncResult> {
  const existing: Array<{ id: string; storagePath: string }> =
    await db.verificationMedia.findMany({
      where: { verificationSheetId },
      select: { id: true, storagePath: true },
    });

  const activePaths = new Set(mediaList.map((m) => m.storagePath));
  const removed = existing.filter((m) => !activePaths.has(m.storagePath));

  if (removed.length > 0) {
    const removedIds = removed.map((m) => m.id);
    await db.verificationMedia.deleteMany({
      where: { id: { in: removedIds } },
    });
  }

  for (const item of mediaList) {
    if (!item.storagePath || !item.fileUrl) continue;
    const alreadyExists = existing.some((m) => m.storagePath === item.storagePath);
    if (!alreadyExists) {
      await db.verificationMedia.create({
        data: {
          verificationSheetId,
          mediaType: "IMAGE",
          fileName: item.fileName || "verification-image.jpg",
          storagePath: item.storagePath,
          fileUrl: item.fileUrl,
          fileSize: Number(item.fileSize) || 0,
          mimeType: item.mimeType || "image/jpeg",
        },
      });
    }
  }

  return { removedStoragePaths: removed.map((m) => m.storagePath) };
}

/**
 * Synchronizes EvaluationMedia rows inside the caller's DB transaction.
 * Does NOT perform external storage deletion inside the transaction; returns
 * removedStoragePaths for recovery auditing. Keep the underlying bytes.
 */
export async function syncEvaluationMedia(
  afterMeetingReportId: string,
  mediaList: MediaItemInput[] = [],
  db: any = prisma
): Promise<MediaSyncResult> {
  const existing: Array<{ id: string; storagePath: string }> =
    await db.evaluationMedia.findMany({
      where: { afterMeetingReportId },
      select: { id: true, storagePath: true },
    });

  const activePaths = new Set(mediaList.map((m) => m.storagePath));
  const removed = existing.filter((m) => !activePaths.has(m.storagePath));

  if (removed.length > 0) {
    const removedIds = removed.map((m) => m.id);
    await db.evaluationMedia.deleteMany({
      where: { id: { in: removedIds } },
    });
  }

  for (const item of mediaList) {
    if (!item.storagePath || !item.fileUrl) continue;
    const alreadyExists = existing.some((m) => m.storagePath === item.storagePath);
    if (!alreadyExists) {
      await db.evaluationMedia.create({
        data: {
          afterMeetingReportId,
          mediaType: item.mediaType === "VIDEO" ? "VIDEO" : "IMAGE",
          fileName:
            item.fileName ||
            (item.mediaType === "VIDEO"
              ? "evaluation-video.mp4"
              : "evaluation-image.jpg"),
          storagePath: item.storagePath,
          fileUrl: item.fileUrl,
          fileSize: Number(item.fileSize) || 0,
          mimeType:
            item.mimeType ||
            (item.mediaType === "VIDEO" ? "video/mp4" : "image/jpeg"),
        },
      });
    }
  }

  return { removedStoragePaths: removed.map((m) => m.storagePath) };
}
