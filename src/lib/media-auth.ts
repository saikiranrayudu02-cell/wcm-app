import { prisma } from "@/lib/prisma";
import { canUserAccessReport, type AuthenticatedUser } from "@/lib/auth-guards";

export interface StoredMediaDescriptor {
  id: string;
  storagePath: string;
}

/**
 * Authorizes access to a StoredMedia record by resolving it to its
 * authoritative owner, report, verification/evaluation media, meeting attachment,
 * or user-scoped draft path.
 *
 * Never treats a UUID alone as an authorization credential.
 */
export async function authorizeStoredMediaAccess(
  user: AuthenticatedUser,
  media: StoredMediaDescriptor
): Promise<{ allowed: boolean; reason?: string }> {
  if (user.role === "ADMIN") {
    return { allowed: true };
  }

  // 1. Check VerificationMedia references
  const vMedia = await prisma.verificationMedia.findFirst({
    where: {
      OR: [
        { storagePath: media.storagePath },
        { fileUrl: { endsWith: `/${media.id}` } },
      ],
    },
    include: {
      verificationSheet: {
        select: {
          status: true,
          meetingReport: {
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
              verificationSheet: {
                select: { state: true, zone: true, status: true },
              },
            },
          },
        },
      },
    },
  });

  if (vMedia?.verificationSheet?.meetingReport) {
    const report = vMedia.verificationSheet.meetingReport;
    if (!canUserAccessReport(user, report)) {
      return { allowed: false, reason: "Forbidden: Outside report scope" };
    }
    // Prevent reviewers from accessing unsubmitted draft media
    if (
      report.leaderId !== user.id &&
      report.status === "DRAFT" &&
      vMedia.verificationSheet.status === "PENDING"
    ) {
      return { allowed: false, reason: "Forbidden: Unsubmitted draft media" };
    }
    return { allowed: true };
  }

  // 2. Check EvaluationMedia references
  const eMedia = await prisma.evaluationMedia.findFirst({
    where: {
      OR: [
        { storagePath: media.storagePath },
        { fileUrl: { endsWith: `/${media.id}` } },
      ],
    },
    include: {
      afterMeetingReport: {
        select: {
          status: true,
          meetingReport: {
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
              verificationSheet: {
                select: { state: true, zone: true },
              },
            },
          },
        },
      },
    },
  });

  if (eMedia?.afterMeetingReport?.meetingReport) {
    const report = eMedia.afterMeetingReport.meetingReport;
    if (!canUserAccessReport(user, report)) {
      return { allowed: false, reason: "Forbidden: Outside report scope" };
    }
    if (
      report.leaderId !== user.id &&
      report.status === "DRAFT" &&
      eMedia.afterMeetingReport.status === "PENDING"
    ) {
      return { allowed: false, reason: "Forbidden: Unsubmitted draft media" };
    }
    return { allowed: true };
  }

  // 3. Check MeetingAttachment references
  const mAttachment = await prisma.meetingAttachment.findFirst({
    where: {
      OR: [
        { storagePath: media.storagePath },
        { fileUrl: { endsWith: `/${media.id}` } },
      ],
    },
    include: {
      meeting: {
        select: {
          currentAssigneeId: true,
          originalLeaderId: true,
          state: true,
          currentAssignee: {
            select: { stateId: true, zoneId: true, state: true, zone: true },
          },
        },
      },
    },
  });

  if (mAttachment?.meeting) {
    const m = mAttachment.meeting;
    if (m.currentAssigneeId === user.id || m.originalLeaderId === user.id) {
      return { allowed: true };
    }
    if (user.role === "STATE_LEADER") {
      const targetState = m.currentAssignee?.state || m.state;
      const sameState =
        (user.stateId && m.currentAssignee?.stateId && user.stateId === m.currentAssignee.stateId) ||
        (user.state && targetState && user.state.toLowerCase() === targetState.toLowerCase());
      return sameState
        ? { allowed: true }
        : { allowed: false, reason: "Forbidden: Outside state scope" };
    }
    if (user.role === "ZONE_LEADER") {
      const targetZone = m.currentAssignee?.zone;
      const sameZone =
        (user.zoneId && m.currentAssignee?.zoneId && user.zoneId === m.currentAssignee.zoneId) ||
        (user.zone && targetZone && user.zone.toLowerCase() === targetZone.toLowerCase());
      return sameZone
        ? { allowed: true }
        : { allowed: false, reason: "Forbidden: Outside zone scope" };
    }
    return { allowed: false, reason: "Forbidden: Not assigned to meeting" };
  }

  // 4. Draft upload owned by the requesting user
  if (media.storagePath.includes(`/draft_${user.id}/`)) {
    return { allowed: true };
  }

  // 5. Fallback: Check if storagePath encodes a report ID the user can access
  const pathSegments = media.storagePath.split("/");
  const recordSegment = pathSegments[1];
  if (recordSegment && !recordSegment.startsWith("draft_")) {
    const report = await prisma.meetingReport.findUnique({
      where: { id: recordSegment },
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
        verificationSheet: { select: { state: true, zone: true, status: true } },
      },
    });
    if (report && canUserAccessReport(user, report)) {
      if (report.leaderId !== user.id && report.status === "DRAFT") {
        return { allowed: false, reason: "Forbidden: Unsubmitted draft media" };
      }
      return { allowed: true };
    }
  }

  return { allowed: false, reason: "Forbidden: Media access denied" };
}

/**
 * Checks whether a storagePath is still referenced by any media or attachment row
 * before permanent deletion.
 */
export async function isStoragePathReferenced(
  storagePath: string
): Promise<boolean> {
  const [vCount, eCount, mCount] = await Promise.all([
    prisma.verificationMedia.count({ where: { storagePath } }),
    prisma.evaluationMedia.count({ where: { storagePath } }),
    prisma.meetingAttachment.count({ where: { storagePath } }),
  ]);
  return vCount + eCount + mCount > 0;
}
