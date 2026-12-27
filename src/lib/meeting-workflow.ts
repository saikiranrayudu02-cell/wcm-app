import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth-guards";
import { formatDateIST, parseAuthoritativeDateIST } from "@/lib/date-ist";
import { reportState } from "@/lib/report-state";
import { parseGeographicLocation } from "@/lib/geographic";
import {
  syncVerificationMedia,
  syncEvaluationMedia,
  executePostCommitMediaCleanup,
} from "@/lib/media-sync";
import { findOrCreateMeetingPerson } from "@/lib/person-service";
import { syncBookingForVerification } from "@/lib/booking-sync";
import {
  dispatchWorkflowNotification,
  resolveZoneLeadersForGeo,
} from "@/lib/notifications/notification-service";
import {
  CanonicalMeetingIdentity,
  isFormEditableByCoordinator,
  isVerificationFinallyApproved,
  MediaItem,
  normalizeEvaluationMediaPayload,
  normalizeVerificationMediaPayload,
  validateAttendanceForSubmission,
  validateEvaluationForSubmission,
  validateVerificationForSubmission,
} from "@/lib/form-schemas";

export class WorkflowError extends Error {
  status: number;
  details?: string[];
  code?: string;

  constructor(message: string, status = 400, details?: string[], code?: string) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export function resolveMeetingDisplayTitle(params: {
  churchMinistryName?: string | null;
  convenerName?: string | null;
  organizerName?: string | null;
  title?: string | null;
  referenceId?: string | null;
  reportId?: string | null;
}): string {
  const church = (params.churchMinistryName || "").trim();
  if (church && church !== "Not Specified") return church;
  const convener = (params.convenerName || params.organizerName || "").trim();
  if (convener) return convener;
  const fallbackTitle = (params.title || "").trim();
  if (fallbackTitle) return fallbackTitle;
  return params.referenceId || params.reportId || "Meeting";
}

export function buildCanonicalIdentity(report: any): CanonicalMeetingIdentity {
  return {
    meetingId: report?.meetingAssignment?.id || null,
    meetingReferenceId: report?.meetingAssignment?.referenceId || null,
    meetingReportId: report?.id || "",
    reportId: report?.reportId || "",
    verificationSheetId: report?.verificationSheet?.id || null,
    attendanceRecordId: report?.attendanceRecord?.id || null,
    afterMeetingReportId: report?.afterMeetingReport?.id || null,
  };
}

export function resolveAuthoritativeCoordinator(report: any) {
  const assignee =
    report?.meetingAssignment?.currentAssignee?.role === "COORDINATOR"
      ? report.meetingAssignment.currentAssignee
      : null;
  const owner = assignee || report?.leader || null;
  return {
    id: owner?.id || report?.leaderId || null,
    name: owner?.name || owner?.username || "Coordinator",
    username: owner?.username || null,
    role: owner?.role || "COORDINATOR",
    state: owner?.state || null,
    zone: owner?.zone || null,
    part: owner?.part || null,
    stateId: owner?.stateId || null,
    zoneId: owner?.zoneId || null,
    districtId: owner?.districtId || null,
  };
}

export async function buildZonePartMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const zoneLeaders = await (prisma as any).user.findMany({
      where: { role: "ZONE_LEADER", isActive: true },
      select: { state: true, stateId: true, zone: true, zoneId: true, part: true },
    });
    for (const zl of zoneLeaders) {
      const partVal = (zl.part || "").trim();
      if (!partVal || ["general unit", "hq", "n/a"].includes(partVal.toLowerCase())) continue;
      if (zl.zoneId) map.set(zl.zoneId, partVal);
      if (zl.zone) {
        if (zl.stateId) {
          map.set(`${zl.stateId}::${zl.zone.toLowerCase()}`, partVal);
        }
        if (zl.state) {
          map.set(`${zl.state.toLowerCase()}::${zl.zone.toLowerCase()}`, partVal);
        }
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return map;
}

export async function resolveMeetingReport(identifier: string) {
  if (!identifier || typeof identifier !== "string") return null;
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  const includeConfig = {
    leader: {
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        state: true,
        part: true,
        zone: true,
        stateId: true,
        zoneId: true,
        districtId: true,
        parentZonalLeaderId: true,
      },
    },
    meetingAssignment: {
      include: {
        attachments: {
          orderBy: { createdAt: "asc" as const },
        },
        originalLeader: {
          select: { id: true, name: true, username: true, role: true },
        },
        currentAssignee: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
            state: true,
            part: true,
            zone: true,
            stateId: true,
            zoneId: true,
            districtId: true,
          },
        },
      },
    },
    verificationSheet: {
      include: {
        media: true,
        arrangedByPerson: true,
      },
    },
    attendanceRecord: true,
    afterMeetingReport: {
      include: {
        media: true,
      },
    },
    auditLogs: {
      include: {
        actor: {
          select: {
            username: true,
            role: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc" as const,
      },
    },
    reviewerComments: {
      include: {
        reviewer: {
          select: {
            username: true,
            role: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc" as const,
      },
    },
  };

  // 1. Direct lookup on MeetingReport by id or legacy reportId
  const direct = await (prisma as any).meetingReport.findFirst({
    where: {
      OR: [{ id: trimmed }, { reportId: trimmed }],
    },
    include: includeConfig,
  });
  if (direct) return direct;

  // 2. Lookup by parent Meeting.id or Meeting.referenceId
  const parentMeeting = await (prisma as any).meeting.findFirst({
    where: {
      OR: [{ id: trimmed }, { referenceId: trimmed }],
    },
    select: { meetingReportId: true },
  });
  if (parentMeeting?.meetingReportId) {
    return await (prisma as any).meetingReport.findUnique({
      where: { id: parentMeeting.meetingReportId },
      include: includeConfig,
    });
  }

  return null;
}

export async function initializeMeetingWorkflow(params: {
  meetingId: string;
  user: AuthenticatedUser;
}) {
  const { meetingId, user } = params;
  const year = new Date().getFullYear();

  return await prisma.$transaction(
    async (tx: any) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${meetingId}))`;

      const meeting = await tx.meeting.findUnique({
        where: { id: meetingId },
        include: {
          meetingReport: {
            include: {
              verificationSheet: true,
            },
          },
        },
      });

      if (!meeting) {
        throw new WorkflowError("Meeting not found", 404);
      }

      if (meeting.status === "CANCELLED" || meeting.status === "COMPLETED") {
        throw new WorkflowError(
          `Cannot start workflow for a meeting with status ${meeting.status}.`,
          400
        );
      }

      // Normal field-work initialization is restricted to the currently assigned Coordinator
      if (user.role !== "COORDINATOR" || meeting.currentAssigneeId !== user.id) {
        throw new WorkflowError(
          "Forbidden: Only the assigned active Coordinator can start verification for this meeting.",
          403
        );
      }

      // Idempotent reuse if already initialized
      if (meeting.meetingReportId && meeting.meetingReport) {
        if (meeting.status !== "IN_PROGRESS") {
          const updatedMeeting = await tx.meeting.update({
            where: { id: meeting.id },
            data: { status: "IN_PROGRESS" },
          });
          return {
            meeting: updatedMeeting,
            meetingId: meeting.id,
            meetingReferenceId: meeting.referenceId,
            meetingReportId: meeting.meetingReport.id,
            reportId: meeting.meetingReport.reportId,
            alreadyInitialized: true,
          };
        }

        return {
          meeting,
          meetingId: meeting.id,
          meetingReferenceId: meeting.referenceId,
          meetingReportId: meeting.meetingReport.id,
          reportId: meeting.meetingReport.reportId,
          alreadyInitialized: true,
        };
      }

      // Concurrency-safe unique reportId
      const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
      const candidateReportId = `MR-${year}-${suffix}`;

      const stateDistrictCity = meeting.villagePlace
        ? `${meeting.state}, ${meeting.district}, ${meeting.villagePlace}`
        : `${meeting.state}, ${meeting.district}`;

      const createdReport = await tx.meetingReport.create({
        data: {
          reportId: candidateReportId,
          title: meeting.organizerName || meeting.referenceId,
          leaderId: meeting.currentAssigneeId,
          status: "DRAFT",
          version: 1,
          verificationSheet: {
            create: {
              status: "PENDING",
              convenerName: meeting.organizerName,
              churchMinistryName: "",
              stateDistrictCity,
              state: meeting.state,
              district: meeting.district,
              part: meeting.villagePlace || null,
              contactNumber: meeting.organizerPhone || "",
              meetingDates: formatDateIST(meeting.meetingDate),
              numberOfDays: 1,
              expectedAttendance: 0,
              meetingSession: meeting.meetingSession || "Morning",
              travelMode: meeting.travelMode || "Car",
              stayLocation: meeting.stayLocation || "",
              yearsOfMinistry: 0,
              churchMembers: 0,
              workersLeaders: 0,
              knowAboutWcm: "YouTube Messages",
              readWcmBooks: false,
              attendedProphetMeeting: false,
              meetingHallStage: "Good",
              soundSystem: "Good",
              accommodationTeam: "Arranged",
              volunteerSupport: "Strong",
            },
          },
        },
        include: {
          verificationSheet: true,
        },
      });

      const updatedMeeting = await tx.meeting.update({
        where: { id: meeting.id },
        data: {
          meetingReportId: createdReport.id,
          status: "IN_PROGRESS",
        },
      });

      await tx.meetingAssignmentHistory.create({
        data: {
          meetingId: meeting.id,
          previousAssigneeId: meeting.currentAssigneeId,
          previousRole: meeting.currentAssigneeRole,
          newAssigneeId: user.id,
          newRole: user.role as any,
          assignedById: user.id,
          assignmentAction: "STATUS_CHANGE",
          status: "IN_PROGRESS",
          remarks: `Verification workflow initiated by ${user.name || user.username}`,
        },
      });

      await tx.reportAuditLog.create({
        data: {
          meetingReportId: createdReport.id,
          actorId: user.id,
          action: "WORKFLOW_INITIALIZED",
          details: `Meeting ${meeting.referenceId} Verification workflow started by ${user.username}`,
          formType: "VERIFICATION",
        },
      });

      return {
        meeting: updatedMeeting,
        meetingId: meeting.id,
        meetingReferenceId: meeting.referenceId,
        meetingReportId: createdReport.id,
        reportId: createdReport.reportId,
        alreadyInitialized: false,
      };
    },
    { maxWait: 20000, timeout: 30000 }
  );
}

function safeInt(val: any): number | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  if (!Number.isSafeInteger(n) || n < 0 || n > 2147483647) {
    throw new WorkflowError("Invalid count", 400);
  }
  return n;
}

function safeBool(val: any): boolean | undefined {
  if (val === undefined || val === null) return undefined;
  return val === true || val === "true" || val === 1 || val === "1";
}

export function assertCoordinatorCanEditReport(user: AuthenticatedUser, report: any) {
  if (user.role !== "COORDINATOR") {
    throw new WorkflowError(
      "Forbidden: Only the assigned Coordinator can edit field-work forms.",
      403
    );
  }
  if (!report.meetingAssignment) {
    throw new WorkflowError(
      "Forbidden: Reports must be linked to an Admin-created Meeting assignment.",
      403
    );
  }
  if (report.leaderId !== user.id || report.meetingAssignment.currentAssigneeId !== user.id) {
    throw new WorkflowError(
      "Forbidden: You are not the currently assigned Coordinator for this Meeting.",
      403
    );
  }
  if (
    report.meetingAssignment.status === "CANCELLED" ||
    report.meetingAssignment.status === "COMPLETED"
  ) {
    throw new WorkflowError(
      `Cannot modify forms for a meeting with status ${report.meetingAssignment.status}.`,
      400
    );
  }
}

type DraftTx = import("@prisma/client").Prisma.TransactionClient;

async function validateMediaOwnership(
  tx: DraftTx,
  items: MediaItem[],
  existing: MediaItem[],
  reportId: string,
  userId: string,
  evaluation: boolean
) {
  for (const item of items) {
    if (existing.some((old) => old.storagePath === item.storagePath && old.fileUrl === item.fileUrl)) {
      continue;
    }
    const [folder, owner] = (item.storagePath || "").split("/");
    const expected = evaluation
      ? item.mediaType === "VIDEO"
        ? "evaluation-videos"
        : "evaluation-images"
      : "verification-images";
    if (folder !== expected || (owner !== reportId && owner !== "draft_" + userId)) {
      throw new WorkflowError("Invalid media owner", 403);
    }
    const file = await tx.storedMedia.findUnique({
      where: { storagePath: item.storagePath },
      select: { id: true, fileSize: true, mimeType: true, fileName: true },
    });
    if (!file || item.fileUrl !== "/api/media/file/" + file.id) {
      throw new WorkflowError("Invalid media reference", 400);
    }
    Object.assign(item, { fileSize: file.fileSize, mimeType: file.mimeType, fileName: file.fileName });
  }
}

export async function lockDraft(tx: DraftTx, report: any, user: AuthenticatedUser) {
  assertCoordinatorCanEditReport(user, report);
  const lock = await tx.meetingReport.updateMany({
    where: { id: report.id, version: report.version, leaderId: user.id },
    data: { version: { increment: 1 } },
  });
  if (
    !lock.count ||
    !(await tx.meeting.findFirst({
      where: {
        meetingReportId: report.id,
        currentAssigneeId: user.id,
        status: { notIn: ["CANCELLED", "COMPLETED"] },
      },
      select: { id: true },
    }))
  ) {
    throw new WorkflowError("Meeting changed or cancelled. Reload before saving.", 409);
  }
}

export async function saveVerificationForm(params: {
  report: any;
  user: AuthenticatedUser;
  vData: any;
  mediaList?: MediaItem[];
  submit?: boolean;
}) {
  const { report, user, vData, mediaList, submit = false } = params;
  assertCoordinatorCanEditReport(user, report);

  const currentVStatus = report.verificationSheet?.status || "PENDING";
  if (!isFormEditableByCoordinator(currentVStatus)) {
    throw new WorkflowError(
      `Verification Form cannot be edited or resubmitted while its status is ${currentVStatus}.`,
      403
    );
  }

  // Normalize geo & person only when relevant
  const geo =
    vData.stateDistrictCity !== undefined
      ? parseGeographicLocation(vData.stateDistrictCity, report.leader)
      : null;

  let person: any = null;
  if (vData.arrangedByName !== undefined || vData.arrangedByPersonId !== undefined) {
    if (vData.arrangedByName || vData.arrangedByPersonId) {
      try {
        person = await findOrCreateMeetingPerson({
          personId: vData.arrangedByPersonId,
          name: vData.arrangedByName,
          phoneNumber: vData.arrangedByPhone,
          notes: vData.arrangedByNotes,
        });
      } catch (err) {
        console.warn("Meeting person link warning:", err);
      }
    }
  }

  // Authoritative scheduled date fallback comes from parent Meeting.meetingDate if set
  const authoritativeMeetingDateStr = report.meetingAssignment?.meetingDate
    ? formatDateIST(report.meetingAssignment.meetingDate)
    : undefined;

  const trimmedMeetingDates =
    typeof vData.meetingDates === "string" ? vData.meetingDates.trim() : "";

  const mergedCandidate = {
    ...(report.verificationSheet || {}),
    ...vData,
    meetingDates:
      trimmedMeetingDates ||
      authoritativeMeetingDateStr ||
      report.verificationSheet?.meetingDates ||
      "",
    numberOfDays: safeInt(vData.numberOfDays) ?? report.verificationSheet?.numberOfDays ?? 1,
    expectedAttendance:
      safeInt(vData.expectedAttendance) ?? report.verificationSheet?.expectedAttendance ?? 0,
  };

  const effectiveImages: MediaItem[] =
    mediaList !== undefined ? mediaList : report.verificationSheet?.media || [];

  if (submit) {
    const errors = validateVerificationForSubmission(mergedCandidate, effectiveImages);
    if (errors.length > 0) {
      throw new WorkflowError("Validation Failed", 400, errors);
    }
  } else if (effectiveImages.length > 5) {
    throw new WorkflowError("Maximum of 5 Verification Images allowed.", 400);
  }

  const now = new Date();
  const actorName = user.username || user.name || "Coordinator";
  const { savedSheet, finalStatus, removedStoragePaths } = await prisma.$transaction(
    async (tx: any) => {
      await lockDraft(tx, report, user);
      const sheet = await tx.verificationSheet.upsert({
        where: { meetingReportId: report.id },
        create: {
          meetingReportId: report.id,
          status: "PENDING",
          convenerName: vData.convenerName || report.meetingAssignment?.organizerName || "",
          churchMinistryName: vData.churchMinistryName || "",
          stateDistrictCity:
            vData.stateDistrictCity ||
            `${report.meetingAssignment?.state || ""}, ${report.meetingAssignment?.district || ""}`,
          state: geo?.state || report.meetingAssignment?.state || null,
          zone: geo?.zone || null,
          district: geo?.district || report.meetingAssignment?.district || null,
          part: geo?.part || null,
          meetingSession: vData.meetingSession || report.meetingAssignment?.meetingSession || "Morning",
          travelMode: vData.travelMode || report.meetingAssignment?.travelMode || "Car",
          travelOtherDetails: vData.travelOtherDetails || null,
          stayLocation: vData.stayLocation || report.meetingAssignment?.stayLocation || null,
          arrangedByPersonId: person ? person.id : vData.arrangedByPersonId || null,
          arrangedByName: person ? person.name : vData.arrangedByName || null,
          arrangedByPhone: person ? person.phoneNumber : vData.arrangedByPhone || null,
          arrangedByNotes: person ? person.notes : vData.arrangedByNotes || null,
          contactNumber: vData.contactNumber || report.meetingAssignment?.organizerPhone || "",
          meetingDates: trimmedMeetingDates || authoritativeMeetingDateStr || "",
          numberOfDays: safeInt(vData.numberOfDays) ?? 1,
          expectedAttendance: safeInt(vData.expectedAttendance) ?? 0,
          yearsOfMinistry: safeInt(vData.yearsOfMinistry) ?? 0,
          churchMembers: safeInt(vData.churchMembers) ?? 0,
          workersLeaders: safeInt(vData.workersLeaders) ?? 0,
          knowAboutWcm: vData.knowAboutWcm || "YouTube Messages",
          readWcmBooks: safeBool(vData.readWcmBooks) ?? false,
          attendedProphetMeeting: safeBool(vData.attendedProphetMeeting) ?? false,
          meetingHallStage: vData.meetingHallStage || "Good",
          soundSystem: vData.soundSystem || "Good",
          accommodationTeam: vData.accommodationTeam || "Arranged",
          volunteerSupport: vData.volunteerSupport || "Strong",
        },
        update: {
          convenerName: vData.convenerName !== undefined ? vData.convenerName : undefined,
          churchMinistryName:
            vData.churchMinistryName !== undefined ? vData.churchMinistryName : undefined,
          stateDistrictCity:
            vData.stateDistrictCity !== undefined ? vData.stateDistrictCity : undefined,
          state: geo ? geo.state : undefined,
          zone: geo ? geo.zone : undefined,
          district: geo ? geo.district : undefined,
          part: geo ? geo.part : undefined,
          meetingSession: vData.meetingSession !== undefined ? vData.meetingSession : undefined,
          travelMode: vData.travelMode !== undefined ? vData.travelMode : undefined,
          travelOtherDetails:
            vData.travelOtherDetails !== undefined ? vData.travelOtherDetails : undefined,
          stayLocation: vData.stayLocation !== undefined ? vData.stayLocation : undefined,
          arrangedByPersonId:
            person
              ? person.id
              : vData.arrangedByPersonId !== undefined
              ? vData.arrangedByPersonId
              : undefined,
          arrangedByName:
            person
              ? person.name
              : vData.arrangedByName !== undefined
              ? vData.arrangedByName
              : undefined,
          arrangedByPhone:
            person
              ? person.phoneNumber
              : vData.arrangedByPhone !== undefined
              ? vData.arrangedByPhone
              : undefined,
          arrangedByNotes:
            person
              ? person.notes
              : vData.arrangedByNotes !== undefined
              ? vData.arrangedByNotes
              : undefined,
          contactNumber: vData.contactNumber !== undefined ? vData.contactNumber : undefined,
          meetingDates:
            vData.meetingDates !== undefined
              ? trimmedMeetingDates || authoritativeMeetingDateStr || ""
              : undefined,
          numberOfDays: safeInt(vData.numberOfDays),
          expectedAttendance: safeInt(vData.expectedAttendance),
          yearsOfMinistry: safeInt(vData.yearsOfMinistry),
          churchMembers: safeInt(vData.churchMembers),
          workersLeaders: safeInt(vData.workersLeaders),
          knowAboutWcm: vData.knowAboutWcm !== undefined ? vData.knowAboutWcm : undefined,
          readWcmBooks: safeBool(vData.readWcmBooks),
          attendedProphetMeeting: safeBool(vData.attendedProphetMeeting),
          meetingHallStage: vData.meetingHallStage !== undefined ? vData.meetingHallStage : undefined,
          soundSystem: vData.soundSystem !== undefined ? vData.soundSystem : undefined,
          accommodationTeam:
            vData.accommodationTeam !== undefined ? vData.accommodationTeam : undefined,
          volunteerSupport: vData.volunteerSupport !== undefined ? vData.volunteerSupport : undefined,
        },
      });

      let removedPaths: string[] = [];
      if (mediaList !== undefined) {
        await validateMediaOwnership(
          tx,
          mediaList,
          report.verificationSheet?.media || [],
          report.id,
          user.id,
          false
        );
        const syncRes = await syncVerificationMedia(sheet.id, mediaList, tx);
        removedPaths = syncRes.removedStoragePaths;
      }

      let statusAfter = sheet.status;
      if (submit) {
        const upd = await tx.verificationSheet.updateMany({
          where: {
            meetingReportId: report.id,
            status: { in: ["PENDING", "REJECTED"] },
          },
          data: {
            status: "SUBMITTED",
            submittedAt: now,
            rejectedAt: null,
          },
        });
        if (upd.count !== 1) {
          throw new WorkflowError("Verification Form was already submitted.", 409);
        }
        statusAfter = "SUBMITTED";

        await tx.meetingReport.update({
          where: { id: report.id },
          data: {
            status: "SUBMITTED",
            submittedAt: report.submittedAt || now,
            title: vData.churchMinistryName?.trim() || undefined,
          },
        });
      }

      await tx.reportAuditLog.create({
        data: {
          meetingReportId: report.id,
          actorId: user.id,
          action: submit ? "VERIFICATION_SUBMITTED" : "VERIFICATION_SAVED",
          details: submit
            ? `Verification Form submitted for review by ${actorName}`
            : `Verification Form draft saved by ${actorName}`,
          formType: "VERIFICATION",
        },
      });

      await syncBookingForVerification(tx, {
        verificationSheet: { ...sheet, status: statusAfter },
        meetingReport: { id: report.id, reportId: report.reportId },
        parentMeeting: report.meetingAssignment,
        actorId: user.id,
        isApproved: statusAfter === "COMPLETED",
      });

      return { savedSheet: sheet, finalStatus: statusAfter, removedStoragePaths: removedPaths };
    }
  );

  // Post-commit storage cleanup (never inside transaction)
  if (removedStoragePaths.length > 0) {
    await executePostCommitMediaCleanup(removedStoragePaths);
  }

  if (submit) {
    const zlIds = await resolveZoneLeadersForGeo({
      parentZonalLeaderId: report.leader?.parentZonalLeaderId,
      zoneId: report.leader?.zoneId,
      stateId: report.leader?.stateId,
      stateName: report.meetingAssignment?.state || savedSheet.state || report.leader?.state,
      zoneName: savedSheet.zone || report.leader?.zone,
    }).catch(() => []);
    const ref = report.meetingAssignment?.referenceId || report.reportId;
    if (zlIds.length > 0) {
      await dispatchWorkflowNotification({
        recipientIds: zlIds,
        senderId: user.id,
        title: `Verification Submitted (${ref})`,
        message: `${actorName} submitted Verification for ${ref} and is awaiting Zonal Leader review.`,
        category: "APPROVALS",
        eventType: "VERIFICATION_SUBMITTED",
        eventKey: `VERIFICATION_SUBMIT_${report.id}_v${report.version + 1}`,
        meetingId: report.id,
        meetingReferenceId: ref,
        formType: "VERIFICATION",
        targetUrl: "/zone-leader/dashboard",
      }).catch(() => {});
    }
  }

  return { status: finalStatus, sheet: savedSheet };
}

export async function saveAttendanceForm(params: {
  report: any;
  user: AuthenticatedUser;
  aData: any;
  submit?: boolean;
}) {
  const { report, user, aData, submit = false } = params;
  assertCoordinatorCanEditReport(user, report);

  if (!isVerificationFinallyApproved(report.verificationSheet?.status)) {
    throw new WorkflowError(
      "Attendance Form is locked until Verification Form receives final Admin approval.",
      400
    );
  }

  const currentAStatus = report.attendanceRecord?.status || "PENDING";
  if (!isFormEditableByCoordinator(currentAStatus)) {
    throw new WorkflowError(
      `Attendance Form cannot be edited or resubmitted while its status is ${currentAStatus}.`,
      403
    );
  }

  const membersVal = safeInt(aData.membersAttended);
  const pastorsVal = safeInt(aData.pastorsAttended);
  if ((membersVal !== undefined && membersVal < 0) || (pastorsVal !== undefined && pastorsVal < 0)) {
    throw new WorkflowError("Attendance counts cannot be negative.", 400);
  }

  const defaultDateStr = report.meetingAssignment?.meetingDate
    ? formatDateIST(report.meetingAssignment.meetingDate)
    : undefined;

  const mergedCandidate = {
    ...(report.attendanceRecord || {}),
    ...aData,
    date: aData.date || report.attendanceRecord?.date || defaultDateStr,
    membersAttended: membersVal ?? report.attendanceRecord?.membersAttended ?? 0,
    pastorsAttended: pastorsVal ?? report.attendanceRecord?.pastorsAttended ?? 0,
  };

  if (submit) {
    const errors = validateAttendanceForSubmission(mergedCandidate);
    if (errors.length > 0) {
      throw new WorkflowError("Validation Failed", 400, errors);
    }
  }

  const now = new Date();
  const parsedDateInfo = aData.date
    ? parseAuthoritativeDateIST(String(aData.date))
    : defaultDateStr
    ? parseAuthoritativeDateIST(defaultDateStr)
    : null;
  if (aData.date && !parsedDateInfo) {
    throw new WorkflowError("Invalid form date", 400);
  }
  const parsedDate = parsedDateInfo ? parsedDateInfo.date : new Date();
  const actorName = user.username || user.name || "Coordinator";

  const savedRecord = await prisma.$transaction(async (tx: any) => {
    await lockDraft(tx, report, user);
    const rec = await tx.attendanceRecord.upsert({
      where: { meetingReportId: report.id },
      create: {
        meetingReportId: report.id,
        status: "PENDING",
        date: parsedDate,
        location: aData.location || report.verificationSheet?.stateDistrictCity || "",
        fieldExecuter: aData.fieldExecuter || "",
        coordinator: aData.coordinator || user.name || user.username || "",
        membersAttended: membersVal ?? 0,
        pastorsAttended: pastorsVal ?? 0,
        remarks: aData.remarks || "",
      },
      update: {
        date: aData.date ? parsedDate : undefined,
        location: aData.location !== undefined ? aData.location : undefined,
        fieldExecuter: aData.fieldExecuter !== undefined ? aData.fieldExecuter : undefined,
        coordinator: aData.coordinator !== undefined ? aData.coordinator : undefined,
        membersAttended: membersVal,
        pastorsAttended: pastorsVal,
        remarks: aData.remarks !== undefined ? aData.remarks : undefined,
      },
    });

    if (submit) {
      const upd = await tx.attendanceRecord.updateMany({
        where: {
          meetingReportId: report.id,
          status: { in: ["PENDING", "REJECTED"] },
        },
        data: {
          status: "SUBMITTED",
          submittedAt: now,
          rejectedAt: null,
        },
      });
      if (upd.count !== 1) {
        throw new WorkflowError("Attendance Form was already submitted.", 409);
      }
      rec.status = "SUBMITTED";
      rec.submittedAt = now;
      rec.rejectedAt = null;
      await tx.meetingReport.update({
        where: { id: report.id },
        data: {
          status: reportState([
            report.verificationSheet?.status,
            "SUBMITTED",
            report.afterMeetingReport?.status,
          ]),
          submittedAt: report.submittedAt || now,
        },
      });
    }

    await tx.reportAuditLog.create({
      data: {
        meetingReportId: report.id,
        actorId: user.id,
        action: submit ? "ATTENDANCE_SUBMITTED" : "ATTENDANCE_SAVED",
        details: submit
          ? `Attendance Form submitted for review by ${actorName}`
          : `Attendance Form draft saved by ${actorName}`,
        formType: "ATTENDANCE",
      },
    });

    return rec;
  });

  if (submit) {
    const zlIds = await resolveZoneLeadersForGeo({
      parentZonalLeaderId: report.leader?.parentZonalLeaderId,
      zoneId: report.leader?.zoneId,
      stateId: report.leader?.stateId,
      stateName: report.meetingAssignment?.state || report.verificationSheet?.state || report.leader?.state,
      zoneName: report.verificationSheet?.zone || report.leader?.zone,
    }).catch(() => []);
    const ref = report.meetingAssignment?.referenceId || report.reportId;
    if (zlIds.length > 0) {
      await dispatchWorkflowNotification({
        recipientIds: zlIds,
        senderId: user.id,
        title: `Attendance Requires Review (${ref})`,
        message: `${actorName} submitted Attendance Register for ${ref}.`,
        category: "APPROVALS",
        eventType: "ATTENDANCE_SUBMITTED",
        eventKey: `ATTENDANCE_SUBMIT_${report.id}_v${report.version + 1}`,
        meetingId: report.id,
        meetingReferenceId: ref,
        formType: "ATTENDANCE",
        targetUrl: "/zone-leader/dashboard",
      }).catch(() => {});
    }
  }

  return { status: savedRecord.status, record: savedRecord };
}

export async function saveEvaluationForm(params: {
  report: any;
  user: AuthenticatedUser;
  rData: any;
  mediaList?: MediaItem[];
  submit?: boolean;
}) {
  const { report, user, rData, mediaList, submit = false } = params;
  assertCoordinatorCanEditReport(user, report);

  if (!isVerificationFinallyApproved(report.verificationSheet?.status)) {
    throw new WorkflowError(
      "After-Meeting Evaluation Form is locked until Verification Form receives final Admin approval.",
      400
    );
  }

  const currentEStatus = report.afterMeetingReport?.status || "PENDING";
  if (!isFormEditableByCoordinator(currentEStatus)) {
    throw new WorkflowError(
      `Evaluation Form cannot be edited or resubmitted while its status is ${currentEStatus}.`,
      403
    );
  }

  const existingMedia: MediaItem[] = report.afterMeetingReport?.media || [];
  const effectiveMedia = mediaList !== undefined ? mediaList : existingMedia;
  const effectiveImages = effectiveMedia.filter((m) => m.mediaType !== "VIDEO");
  const effectiveVideos = effectiveMedia.filter((m) => m.mediaType === "VIDEO");

  const membersCount = safeInt(rData.followingWcmMembersCount);
  if (membersCount !== undefined && membersCount < 0) {
    throw new WorkflowError("Following WCM Members Count cannot be negative.", 400);
  }

  const mergedCandidate = {
    ...(report.afterMeetingReport || {}),
    ...rData,
    followingWcmMembersCount:
      membersCount ?? report.afterMeetingReport?.followingWcmMembersCount ?? 0,
  };

  if (submit) {
    const errors = validateEvaluationForSubmission(
      mergedCandidate,
      effectiveImages,
      effectiveVideos
    );
    if (errors.length > 0) {
      throw new WorkflowError("Validation Failed", 400, errors);
    }
  } else if (effectiveImages.length > 5) {
    throw new WorkflowError("Maximum of 5 Evaluation Images allowed.", 400);
  }

  const parsedSubmissionDate = (() => {
    if (!rData.submissionDate) return undefined;
    const d = new Date(rData.submissionDate);
    if (isNaN(d.getTime())) throw new WorkflowError("Invalid submission date format.", 400);
    return d;
  })();

  const now = new Date();
  const actorName = user.username || user.name || "Coordinator";

  const { savedEval, finalStatus, removedStoragePaths } = await prisma.$transaction(
    async (tx: any) => {
      await lockDraft(tx, report, user);
      const evalRecord = await tx.afterMeetingReport.upsert({
        where: { meetingReportId: report.id },
        create: {
          meetingReportId: report.id,
          status: "PENDING",
          overallMeetingOutcome: rData.overallMeetingOutcome || "Good",
          congregationResponse: rData.congregationResponse || "Positive & Engaged",
          continueFellowship: safeBool(rData.continueFellowship) ?? true,
          futureOpportunities: Array.isArray(rData.futureOpportunities)
            ? rData.futureOpportunities
            : [],
          localChurchInfluence: rData.localChurchInfluence || "Medium",
          networkOfPastors: rData.networkOfPastors || "Moderate",
          strengthsObserved: rData.strengthsObserved || "",
          challengesObserved: rData.challengesObserved || "",
          opportunityForWcm: rData.opportunityForWcm || "",
          coordinatorName: rData.coordinatorName || user.name || user.username || "",
          designation: rData.designation || "Coordinator",
          signature: rData.signature || "",
          submissionDate: parsedSubmissionDate ?? now,
          followingWcmMembersCount: membersCount ?? 0,
        },
        update: {
          overallMeetingOutcome:
            rData.overallMeetingOutcome !== undefined ? rData.overallMeetingOutcome : undefined,
          congregationResponse:
            rData.congregationResponse !== undefined ? rData.congregationResponse : undefined,
          continueFellowship: safeBool(rData.continueFellowship),
          futureOpportunities: Array.isArray(rData.futureOpportunities)
            ? rData.futureOpportunities
            : undefined,
          localChurchInfluence:
            rData.localChurchInfluence !== undefined ? rData.localChurchInfluence : undefined,
          networkOfPastors:
            rData.networkOfPastors !== undefined ? rData.networkOfPastors : undefined,
          strengthsObserved:
            rData.strengthsObserved !== undefined ? rData.strengthsObserved : undefined,
          challengesObserved:
            rData.challengesObserved !== undefined ? rData.challengesObserved : undefined,
          opportunityForWcm:
            rData.opportunityForWcm !== undefined ? rData.opportunityForWcm : undefined,
          coordinatorName: rData.coordinatorName !== undefined ? rData.coordinatorName : undefined,
          designation: rData.designation !== undefined ? rData.designation : undefined,
          signature: rData.signature !== undefined ? rData.signature : undefined,
          submissionDate: parsedSubmissionDate,
          followingWcmMembersCount: membersCount,
        },
      });

      let removedPaths: string[] = [];
      if (mediaList !== undefined) {
        await validateMediaOwnership(
          tx,
          mediaList,
          existingMedia,
          report.id,
          user.id,
          true
        );
        const syncRes = await syncEvaluationMedia(evalRecord.id, mediaList, tx);
        removedPaths = syncRes.removedStoragePaths;
      }

      let statusAfter = evalRecord.status;
      if (submit) {
        const upd = await tx.afterMeetingReport.updateMany({
          where: {
            meetingReportId: report.id,
            status: { in: ["PENDING", "REJECTED"] },
          },
          data: {
            status: "SUBMITTED",
            submittedAt: now,
            rejectedAt: null,
          },
        });
        if (upd.count !== 1) {
          throw new WorkflowError("Evaluation Form was already submitted.", 409);
        }
        statusAfter = "SUBMITTED";

        await tx.meetingReport.update({
          where: { id: report.id },
          data: {
            status: "SUBMITTED",
            submittedAt: report.submittedAt || now,
          },
        });
      }

      await tx.reportAuditLog.create({
        data: {
          meetingReportId: report.id,
          actorId: user.id,
          action: submit ? "EVALUATION_SUBMITTED" : "EVALUATION_SAVED",
          details: submit
            ? `After-Meeting Evaluation Form submitted for review by ${actorName}`
            : `After-Meeting Evaluation Form draft saved by ${actorName}`,
          formType: "EVALUATION",
        },
      });

      return { savedEval: evalRecord, finalStatus: statusAfter, removedStoragePaths: removedPaths };
    }
  );

  // Post-commit storage cleanup (never inside transaction)
  if (removedStoragePaths.length > 0) {
    await executePostCommitMediaCleanup(removedStoragePaths);
  }

  if (submit) {
    const zlIds = await resolveZoneLeadersForGeo({
      parentZonalLeaderId: report.leader?.parentZonalLeaderId,
      zoneId: report.leader?.zoneId,
      stateId: report.leader?.stateId,
      stateName: report.meetingAssignment?.state || report.verificationSheet?.state || report.leader?.state,
      zoneName: report.verificationSheet?.zone || report.leader?.zone,
    }).catch(() => []);
    const ref = report.meetingAssignment?.referenceId || report.reportId;
    if (zlIds.length > 0) {
      await dispatchWorkflowNotification({
        recipientIds: zlIds,
        senderId: user.id,
        title: `Evaluation Submitted (${ref})`,
        message: `${actorName} submitted After-Meeting Evaluation for ${ref}.`,
        category: "APPROVALS",
        eventType: "EVALUATION_SUBMITTED",
        eventKey: `EVALUATION_SUBMIT_${report.id}_v${report.version + 1}`,
        meetingId: report.id,
        meetingReferenceId: ref,
        formType: "EVALUATION",
        targetUrl: "/zone-leader/dashboard",
      }).catch(() => {});
    }
  }

  return { status: finalStatus, record: savedEval };
}

export { normalizeVerificationMediaPayload, normalizeEvaluationMediaPayload };
