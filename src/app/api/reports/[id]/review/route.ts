import { reportState } from "@/lib/report-state";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { syncBookingForVerification } from "@/lib/booking-sync";
import { resolveMeetingReport } from "@/lib/meeting-workflow";
import { dispatchPushForNotifications, PushDispatchTarget } from "@/lib/notifications/push-notification-service";
import { resolveNotificationRoute } from "@/lib/notifications/notification-events";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ZONE_LEADER", "STATE_LEADER", "ADMIN"]);
    if (!authRes.ok) return authRes.response;
    const sessionUser = authRes.user;

    const { id: rawReportId } = await props.params;
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const { formType = "VERIFICATION", action, comment } = body;

    if (typeof formType !== "string" || typeof action !== "string") {
      return NextResponse.json({ error: "formType and action must be strings" }, { status: 400 });
    }
    if (comment !== undefined && comment !== null && typeof comment !== "string") {
      return NextResponse.json({ error: "comment must be a string" }, { status: 400 });
    }

    const normalizedFormType = formType.toUpperCase();
    if (!["VERIFICATION", "ATTENDANCE", "EVALUATION", "AFTER_MEETING"].includes(normalizedFormType)) {
      return NextResponse.json({ error: "Invalid formType. Must be VERIFICATION, ATTENDANCE, or EVALUATION" }, { status: 400 });
    }
    const targetFormKey = normalizedFormType === "AFTER_MEETING" ? "EVALUATION" : normalizedFormType;

    const normalizedAction = action.toUpperCase();
    if (!normalizedAction || !["APPROVE", "FORWARD", "REJECT", "REQUEST_CHANGES"].includes(normalizedAction)) {
      return NextResponse.json({ error: "Invalid action. Must be FORWARD, APPROVE, or REJECT" }, { status: 400 });
    }

    if (["REJECT", "REQUEST_CHANGES"].includes(normalizedAction) && (!comment || !comment.trim())) {
      return NextResponse.json({ error: "Reviewer comment is required for rejection." }, { status: 400 });
    }

    const report = await resolveMeetingReport(rawReportId);

    if (!report) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }
    const reportId = report.id;

    const { role } = sessionUser;

    // Get the current form record and status
    let currentFormRecord: any = null;
    if (targetFormKey === "VERIFICATION") {
      currentFormRecord = report.verificationSheet;
    } else if (targetFormKey === "ATTENDANCE") {
      currentFormRecord = report.attendanceRecord;
    } else if (targetFormKey === "EVALUATION") {
      currentFormRecord = report.afterMeetingReport;
    }

    if (!currentFormRecord) {
      return NextResponse.json({ error: `${targetFormKey} form record not found for this meeting.` }, { status: 404 });
    }

    const currentFormStatus = currentFormRecord.status;

    if (currentFormStatus === "COMPLETED") {
      return NextResponse.json({ error: "Cannot review a form that has already been approved and completed." }, { status: 400 });
    }

    if (currentFormStatus === "PENDING") {
      return NextResponse.json({ error: "Cannot review a form that has not been submitted yet." }, { status: 400 });
    }

    // Role-based validation and stage progression
    let nextFormStatus: any = currentFormStatus;
    let auditAction = "";
    let auditDetails = "";

    if (role === "ZONE_LEADER") {
      const isSameZone = Boolean(
        report.leader?.parentZonalLeaderId === sessionUser.id ||
          (sessionUser.zoneId && report.leader?.zoneId === sessionUser.zoneId) ||
          (sessionUser.zone &&
            (report.leader?.zone === sessionUser.zone ||
              report.verificationSheet?.zone === sessionUser.zone))
      );
      if (!isSameZone) {
        return NextResponse.json({ error: "Forbidden: You can only review meetings within your zone." }, { status: 403 });
      }

      if (currentFormStatus !== "SUBMITTED") {
        return NextResponse.json({
          error: `Forbidden: As Zonal Leader, you can only review forms with status SUBMITTED. Current status is ${currentFormStatus}.`,
        }, { status: 403 });
      }

      if (normalizedAction === "FORWARD" || normalizedAction === "APPROVE") {
        nextFormStatus = "FORWARDED_TO_STATE";
        auditAction = `${targetFormKey}_FORWARDED_TO_STATE`;
        auditDetails = `Zonal Leader ${sessionUser.username} reviewed and forwarded ${targetFormKey} Form to State Leader.`;
      } else {
        nextFormStatus = "REJECTED";
        auditAction = `${targetFormKey}_REJECTED`;
        auditDetails = `Zonal Leader ${sessionUser.username} rejected ${targetFormKey} Form: "${comment}"`;
      }
    } else if (role === "STATE_LEADER") {
      const isSameState = Boolean(
        (sessionUser.stateId && report.leader.stateId === sessionUser.stateId) ||
          (sessionUser.state &&
            (report.leader.state === sessionUser.state ||
              report.verificationSheet?.state === sessionUser.state))
      );
      if (!isSameState) {
        return NextResponse.json({ error: "Forbidden: You can only review meetings within your state." }, { status: 403 });
      }

      if (currentFormStatus !== "FORWARDED_TO_STATE") {
        return NextResponse.json({
          error: `Forbidden: As State Leader, you can only review forms that are FORWARDED_TO_STATE. Current status is ${currentFormStatus}.`,
        }, { status: 403 });
      }

      if (normalizedAction === "FORWARD" || normalizedAction === "APPROVE") {
        nextFormStatus = "FORWARDED_TO_ADMIN";
        auditAction = `${targetFormKey}_FORWARDED_TO_ADMIN`;
        auditDetails = `State Leader ${sessionUser.username} reviewed and forwarded ${targetFormKey} Form to Admin.`;
      } else {
        nextFormStatus = "REJECTED";
        auditAction = `${targetFormKey}_REJECTED`;
        auditDetails = `State Leader ${sessionUser.username} rejected ${targetFormKey} Form: "${comment}"`;
      }
    } else if (role === "ADMIN") {
      if (currentFormStatus !== "FORWARDED_TO_ADMIN") {
        return NextResponse.json({
          error: `Forbidden: Admin can only review forms after Zone Leader and State Leader reviews are completed (FORWARDED_TO_ADMIN). Current status is ${currentFormStatus}.`,
        }, { status: 403 });
      }
      if (normalizedAction === "APPROVE" || normalizedAction === "FORWARD") {
        nextFormStatus = "COMPLETED";
        auditAction = `${targetFormKey}_COMPLETED`;
        auditDetails = `Admin ${sessionUser.username} gave final approval to ${targetFormKey} Form. Marked COMPLETED.`;
      } else {
        nextFormStatus = "REJECTED";
        auditAction = `${targetFormKey}_REJECTED`;
        auditDetails = `Admin ${sessionUser.username} rejected ${targetFormKey} Form: "${comment}"`;
      }
    } else {
      return NextResponse.json({ error: "Forbidden: You do not have permission to review forms." }, { status: 403 });
    }

    const now = new Date();

    const pushTargets: PushDispatchTarget[] = [];
    await prisma.$transaction(async (tx) => {
      const lock = await tx.meetingReport.updateMany({
        where: { id:reportId, version:report.version, leaderId:report.leaderId },
        data: { version: { increment:1 } },
      });
      if (!lock.count || (body.expectedVersion !== undefined && body.expectedVersion !== report.version))
        throw new Error("CONCURRENT_REVIEW_CONFLICT");
      if (report.meetingAssignment) {
        const current = await tx.$queryRaw<{id:string}[]>`
          SELECT id FROM meetings WHERE id=${report.meetingAssignment.id}
          AND meeting_report_id=${reportId} AND status NOT IN ('CANCELLED','COMPLETED')
          FOR UPDATE`;
        if (!current.length) throw new Error("CONCURRENT_REVIEW_CONFLICT");
      }
      // 1. Atomic conditional update on the individual form to prevent concurrent stage-skipping
      if (targetFormKey === "VERIFICATION") {
        const upd = await tx.verificationSheet.updateMany({
          where: { meetingReportId: reportId, status: currentFormStatus },
          data: {
            status: nextFormStatus,
            approvedAt: nextFormStatus === "COMPLETED" ? now : undefined,
            rejectedAt: nextFormStatus === "REJECTED" ? now : undefined,
          },
        });
        if (upd.count !== 1) {
          throw new Error("CONCURRENT_REVIEW_CONFLICT");
        }
        if (nextFormStatus === "COMPLETED" && report.verificationSheet) {
          await syncBookingForVerification(tx, {
            verificationSheet: { ...report.verificationSheet, status: "COMPLETED" },
            meetingReport: { id: report.id, reportId: report.reportId },
            parentMeeting: report.meetingAssignment,
            actorId: sessionUser.id,
            isApproved: true,
          });
        }
      } else if (targetFormKey === "ATTENDANCE") {
        const upd = await tx.attendanceRecord.updateMany({
          where: { meetingReportId: reportId, status: currentFormStatus },
          data: {
            status: nextFormStatus,
            approvedAt: nextFormStatus === "COMPLETED" ? now : undefined,
            rejectedAt: nextFormStatus === "REJECTED" ? now : undefined,
          },
        });
        if (upd.count !== 1) {
          throw new Error("CONCURRENT_REVIEW_CONFLICT");
        }
      } else if (targetFormKey === "EVALUATION") {
        const upd = await tx.afterMeetingReport.updateMany({
          where: { meetingReportId: reportId, status: currentFormStatus },
          data: {
            status: nextFormStatus,
            approvedAt: nextFormStatus === "COMPLETED" ? now : undefined,
            rejectedAt: nextFormStatus === "REJECTED" ? now : undefined,
          },
        });
        if (upd.count !== 1) {
          throw new Error("CONCURRENT_REVIEW_CONFLICT");
        }
      }

      // 2. Save reviewer comment with formType
      if (comment && comment.trim()) {
        await tx.reviewerComment.create({
          data: {
            meetingReportId: reportId,
            reviewerId: sessionUser.id,
            formType: targetFormKey,
            comment: comment.trim(),
          },
        });
      }

      // 3. Log audit entry with formType
      await tx.reportAuditLog.create({
        data: {
          meetingReportId: reportId,
          actorId: sessionUser.id,
          action: auditAction,
          details: auditDetails,
          formType: targetFormKey,
        },
      });

      // 4. Check 3-form completion: Meeting becomes COMPLETED & MeetingReport becomes APPROVED ONLY when ALL 3 forms are COMPLETED
      const [vAfter, aAfter, eAfter] = await Promise.all([
        tx.verificationSheet.findUnique({ where: { meetingReportId: reportId }, select: { status: true } }),
        tx.attendanceRecord.findUnique({ where: { meetingReportId: reportId }, select: { status: true } }),
        tx.afterMeetingReport.findUnique({ where: { meetingReportId: reportId }, select: { status: true } }),
      ]);

      const allThreeApproved =
        vAfter?.status === "COMPLETED" &&
        aAfter?.status === "COMPLETED" &&
        eAfter?.status === "COMPLETED";

      const nextReportStatus = reportState([vAfter?.status, aAfter?.status, eAfter?.status]);

      await tx.meetingReport.update({
        where: { id: reportId },
        data: {

          ...(nextReportStatus ? { status: nextReportStatus } : {}),
        },
      });

      if (allThreeApproved && report.meetingAssignment) {
        const completed = await tx.meeting.updateMany({
          where: { id: report.meetingAssignment.id, meetingReportId:reportId, status:{notIn:["CANCELLED","COMPLETED"]} },
          data: { status: "COMPLETED" },
        });
        if (completed.count !== 1) throw new Error("CONCURRENT_REVIEW_CONFLICT");
      }

      if (allThreeApproved && (report.verificationSheet || report.meetingAssignment)) {
        await tx.meetingBooking.updateMany({
          where: {
            OR: [
              ...(report.meetingAssignment?.id
                ? [{ meetingId: report.meetingAssignment.id }]
                : []),
              ...(report.verificationSheet?.id
                ? [{ verificationSheetId: report.verificationSheet.id }]
                : []),
              ...(report.meetingAssignment?.referenceId
                ? [{ meetingId:null, additionalNotes: { startsWith: `MTG:${report.meetingAssignment.referenceId} |` } }]
                : []),
            ],
            status: { not: "CANCELLED" },
          },
          data: { status: "COMPLETED" },
        });
      }

      // 5. Send notifications (persisted in transaction, pushed after commit)
      const officialRef = report.meetingAssignment?.referenceId || report.reportId;
      const reviewEventType = `${targetFormKey}_${nextFormStatus === "COMPLETED" ? "APPROVED" : nextFormStatus}`;
      const coordTargetUrl = resolveNotificationRoute({
        role: "COORDINATOR",
        eventType: reviewEventType,
        meetingId: report.id,
        formType: targetFormKey,
      });

      const isVerificationUnlock = targetFormKey === "VERIFICATION" && nextFormStatus === "COMPLETED";
      const notifTitle = isVerificationUnlock
        ? `Verification Approved (${officialRef})`
        : `${targetFormKey} Form: ${nextFormStatus.replace(/_/g, " ")}`;
      const notifMsg = isVerificationUnlock
        ? `Verification for ${officialRef} received final Admin approval. Attendance and Evaluation forms are now unlocked.`
        : `${auditDetails}${comment ? ` Comment: "${comment}"` : ""}`;

      const coordNotif = await tx.notification.create({
        data: {
          recipientId: report.leaderId,
          senderId: sessionUser.id,
          title: notifTitle,
          message: notifMsg,
          category: "APPROVALS",
          eventType: reviewEventType,
          meetingId: report.id,
          meetingReferenceId: officialRef,
          formType: targetFormKey,
          targetUrl: coordTargetUrl,
          deliveryStatus: "QUEUED",
        },
        select: { id: true },
      });
      pushTargets.push({
        notificationId: coordNotif.id,
        recipientId: report.leaderId,
        title: notifTitle,
        body: notifMsg,
        category: "APPROVALS",
        eventType: reviewEventType,
        meetingId: report.id,
        meetingReferenceId: officialRef,
        formType: targetFormKey,
        targetUrl: coordTargetUrl,
      });

      if (allThreeApproved) {
        const compTitle = `Meeting Completed (${officialRef})`;
        const compMsg = `All three forms for ${officialRef} have received final Admin approval and the meeting is now completed.`;
        const compNotif = await tx.notification.create({
          data: {
            recipientId: report.leaderId,
            senderId: sessionUser.id,
            title: compTitle,
            message: compMsg,
            category: "APPROVALS",
            eventType: "MEETING_COMPLETED",
            eventKey: `MEETING_COMPLETED_${report.id}_${report.leaderId}`,
            meetingId: report.id,
            meetingReferenceId: officialRef,
            targetUrl: `/coordinator/report/${report.id}`,
            deliveryStatus: "QUEUED",
          },
          select: { id: true },
        });
        pushTargets.push({
          notificationId: compNotif.id,
          recipientId: report.leaderId,
          title: compTitle,
          body: compMsg,
          category: "APPROVALS",
          eventType: "MEETING_COMPLETED",
          meetingId: report.id,
          meetingReferenceId: officialRef,
          targetUrl: `/coordinator/report/${report.id}`,
        });
      }

      // Forwarding notifications
      if (nextFormStatus === "FORWARDED_TO_STATE") {
        const targetState =
          report.meetingAssignment?.state ||
          report.verificationSheet?.state ||
          report.leader?.state ||
          null;
        const targetStateId = report.leader?.stateId || null;
        const stateLeaders = await tx.user.findMany({
          where: {
            role: "STATE_LEADER",
            isActive: true,
            ...(targetStateId || targetState
              ? {
                  OR: [
                    ...(targetStateId ? [{ stateId: targetStateId }] : []),
                    ...(targetState ? [{ state: { equals: targetState, mode: "insensitive" as const } }] : []),
                  ],
                }
              : { id: "__none__" }),
          },
        });
        for (const sl of stateLeaders) {
          const slTitle = `Pending Review: ${targetFormKey} Form (${officialRef})`;
          const slMsg = `${officialRef} ${targetFormKey} Form was forwarded to you for State review by ${sessionUser.username}.`;
          const slUrl = "/state-leader/dashboard";
          const slNotif = await tx.notification.create({
            data: {
              recipientId: sl.id,
              senderId: sessionUser.id,
              title: slTitle,
              message: slMsg,
              category: "APPROVALS",
              eventType: reviewEventType,
              meetingId: report.id,
              meetingReferenceId: officialRef,
              formType: targetFormKey,
              targetUrl: slUrl,
              deliveryStatus: "QUEUED",
            },
            select: { id: true },
          });
          pushTargets.push({
            notificationId: slNotif.id,
            recipientId: sl.id,
            title: slTitle,
            body: slMsg,
            category: "APPROVALS",
            eventType: reviewEventType,
            meetingId: report.id,
            meetingReferenceId: officialRef,
            formType: targetFormKey,
            targetUrl: slUrl,
          });
        }
      } else if (nextFormStatus === "FORWARDED_TO_ADMIN") {
        const admins = await tx.user.findMany({
          where: { role: "ADMIN", isActive: true },
        });
        for (const adminUser of admins) {
          const admTitle = `Pending Admin Approval: ${targetFormKey} Form (${officialRef})`;
          const admMsg = `${officialRef} ${targetFormKey} Form was forwarded to Admin review by ${sessionUser.username}.`;
          const admUrl = "/admin/dashboard";
          const admNotif = await tx.notification.create({
            data: {
              recipientId: adminUser.id,
              senderId: sessionUser.id,
              title: admTitle,
              message: admMsg,
              category: "APPROVALS",
              eventType: reviewEventType,
              meetingId: report.id,
              meetingReferenceId: officialRef,
              formType: targetFormKey,
              targetUrl: admUrl,
              deliveryStatus: "QUEUED",
            },
            select: { id: true },
          });
          pushTargets.push({
            notificationId: admNotif.id,
            recipientId: adminUser.id,
            title: admTitle,
            body: admMsg,
            category: "APPROVALS",
            eventType: reviewEventType,
            meetingId: report.id,
            meetingReferenceId: officialRef,
            formType: targetFormKey,
            targetUrl: admUrl,
          });
        }
      }
    }, { maxWait: 20000, timeout: 30000 });

    if (pushTargets.length > 0) {
      await dispatchPushForNotifications(pushTargets).catch((err) =>
        console.warn("Review push warning:", err)
      );
    }

    return NextResponse.json({
      message: `${targetFormKey} Form status updated to ${nextFormStatus}`,
      formType: targetFormKey,
      status: nextFormStatus,
    });
  } catch (err: any) {
    if (err?.message === "CONCURRENT_REVIEW_CONFLICT") {
      return NextResponse.json(
        { error: "Conflict: This form was already reviewed by another request. Please refresh." },
        { status: 409 }
      );
    }
    console.error("POST /api/reports/[id]/review error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
