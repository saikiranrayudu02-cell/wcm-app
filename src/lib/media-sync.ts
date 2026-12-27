import { prisma } from "@/lib/prisma";
import { deleteFromStorage } from "@/lib/storage";
import { isStoragePathReferenced } from "@/lib/media-auth";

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
 * removedStoragePaths for safe post-commit cleanup.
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
 * removedStoragePaths for safe post-commit cleanup.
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

async function enqueuePendingMediaCleanup(
  storagePath: string,
  errorMessage: string
) {
  try {
    const nextRetryAt = new Date(Date.now() + 15 * 60 * 1000);
    await (prisma as any).pendingMediaCleanup.upsert({
      where: { storagePath },
      create: {
        storagePath,
        attempts: 1,
        lastError: errorMessage.slice(0, 500),
        nextRetryAt,
      },
      update: {
        attempts: { increment: 1 },
        lastError: errorMessage.slice(0, 500),
        nextRetryAt,
      },
    });
  } catch (err) {
    console.warn("Could not enqueue pending media cleanup:", err);
  }
}

/**
 * Safely deletes removed physical media strictly AFTER the DB transaction commits.
 * Verifies no active DB references remain and persists failed cleanups for retry.
 */
export async function executePostCommitMediaCleanup(
  removedStoragePaths: string[],
  deps: {
    isReferenced?: (path: string) => Promise<boolean>;
    deleteFile?: (path: string) => Promise<boolean>;
    enqueueRetry?: (path: string, err: string) => Promise<void>;
  } = {}
): Promise<{ deleted: string[]; skippedReferenced: string[]; failed: string[] }> {
  const uniquePaths = Array.from(new Set(removedStoragePaths.filter(Boolean)));
  const isReferenced = deps.isReferenced || isStoragePathReferenced;
  const deleteFile = deps.deleteFile || deleteFromStorage;
  const enqueueRetry = deps.enqueueRetry || enqueuePendingMediaCleanup;

  const deleted: string[] = [];
  const skippedReferenced: string[] = [];
  const failed: string[] = [];

  for (const storagePath of uniquePaths) {
    try {
      const stillReferenced = await isReferenced(storagePath);
      if (stillReferenced || !storagePath.includes("/draft_")) {
        skippedReferenced.push(storagePath);
        continue;
      }
      const ok = await deleteFile(storagePath);
      if (ok) {
        deleted.push(storagePath);
      } else {
        failed.push(storagePath);
        await enqueueRetry(storagePath, "deleteFromStorage returned false");
      }
    } catch (err: any) {
      failed.push(storagePath);
      await enqueueRetry(storagePath, err?.message || "Unknown cleanup error");
    }
  }

  return { deleted, skippedReferenced, failed };
}

/**
 * Scheduled cleanup for:
 * 1) Retrying failed post-commit media cleanups
 * 2) Removing abandoned /draft_ uploads older than retentionHours (default 168h / 7 days)
 * Never deletes submitted, referenced, or active draft media.
 */
export async function runScheduledMediaCleanup(options: {
  dryRun?: boolean;
  retentionHours?: number;
  limit?: number;
  actorId?: string | null;
} = {}) {
  const dryRun = Boolean(options.dryRun);
  const retentionHours = Math.max(24, Number(options.retentionHours) || 168);
  const limit = Math.min(500, Math.max(1, Number(options.limit) || 100));
  const cutoff = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
  const now = new Date();

  let pendingRetried = 0;
  let pendingDeleted = 0;

  try {
    const dueRows: Array<{ id: string; storagePath: string; attempts: number }> =
      await (prisma as any).pendingMediaCleanup.findMany({
        where: { nextRetryAt: { lte: now } },
        take: limit,
        orderBy: { nextRetryAt: "asc" },
      });

    for (const row of dueRows) {
      pendingRetried += 1;
      const referenced = await isStoragePathReferenced(row.storagePath);
      if (referenced) {
        if (!dryRun) {
          await (prisma as any).pendingMediaCleanup.delete({ where: { id: row.id } });
        }
        continue;
      }
      if (!dryRun) {
        const ok = await deleteFromStorage(row.storagePath);
        if (ok) {
          pendingDeleted += 1;
          await (prisma as any).pendingMediaCleanup.delete({ where: { id: row.id } });
        } else {
          const backoffMs = Math.min(24 * 60 * 60 * 1000, Math.pow(2, row.attempts) * 15 * 60 * 1000);
          await (prisma as any).pendingMediaCleanup.update({
            where: { id: row.id },
            data: {
              attempts: { increment: 1 },
              nextRetryAt: new Date(Date.now() + backoffMs),
              lastError: "Retry deleteFromStorage returned false",
            },
          });
        }
      }
    }
  } catch (err) {
    console.warn("Pending media cleanup table unavailable or failed:", err);
  }

  const candidateDrafts: Array<{ id: string; storagePath: string }> =
    await (prisma as any).storedMedia.findMany({
      where: {
        storagePath: { contains: "/draft_" },
        createdAt: { lt: cutoff },
      },
      select: { id: true, storagePath: true },
      take: limit,
      orderBy: { createdAt: "asc" },
    });

  let abandonedFound = 0;
  let abandonedDeleted = 0;

  for (const draft of candidateDrafts) {
    const referenced = await isStoragePathReferenced(draft.storagePath);
    if (referenced) continue;
    abandonedFound += 1;
    if (!dryRun) {
      const ok = await deleteFromStorage(draft.storagePath);
      if (ok) abandonedDeleted += 1;
    }
  }

  if (!dryRun && options.actorId) {
    await prisma.organizationAuditLog
      .create({
        data: {
          actorId: options.actorId,
          action: "MEDIA_CLEANUP_RUN",
          entityType: "MEDIA",
          remarks: `Media cleanup completed: pendingDeleted=${pendingDeleted}/${pendingRetried}, abandonedDeleted=${abandonedDeleted}/${abandonedFound}, retentionHours=${retentionHours}`,
        },
      })
      .catch(() => {});
  }

  return {
    dryRun,
    retentionHours,
    pendingRetried,
    pendingDeleted,
    abandonedFound,
    abandonedDeleted,
  };
}
