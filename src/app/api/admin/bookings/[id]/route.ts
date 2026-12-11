import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { parseAuthoritativeDateIST } from "@/lib/date-ist";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;

    const { id } = await props.params;

    const booking = await prisma.meetingBooking.findUnique({
      where: { id },
      include: {
        verificationSheet: true,
        auditLogs: {
          orderBy: { createdAt: "desc" },
          include: {
            changedBy: {
              select: {
                id: true,
                name: true,
                username: true,
              },
            },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    return NextResponse.json({ booking });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const user = authRes.user;
    const { id } = await props.params;
    const body = await request.json();
    const { action, reason, ...updateFields } = body;

    if (updateFields.meetingDateStr) {
      const parsedIST = parseAuthoritativeDateIST(updateFields.meetingDateStr);
      if (!parsedIST) {
        return NextResponse.json(
          { error: "Invalid meetingDateStr format. Expected YYYY-MM-DD." },
          { status: 400 }
        );
      }
      updateFields.meetingDateStr = parsedIST.dateStr;
      updateFields.meetingDate = parsedIST.date;
    }

    const existingBooking = await prisma.meetingBooking.findUnique({
      where: { id },
      include: {
        verificationSheet: { select: { status: true } },
      },
    });

    if (!existingBooking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // 0. ACTION: ASSIGN_DATE (Reassign an ON_HOLD request to an available date as WORK_IN_PROGRESS)
    if (action === "ASSIGN_DATE") {
      const targetDateStr = updateFields.meetingDateStr;
      const targetSession = updateFields.meetingSession || existingBooking.meetingSession;
      const parsedTargetIST = parseAuthoritativeDateIST(targetDateStr);
      if (!parsedTargetIST) {
        return NextResponse.json({ error: "A valid target meetingDateStr (YYYY-MM-DD) is required" }, { status: 400 });
      }

      const assignTx: any = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${targetDateStr}))`;

        const conflicting = await tx.meetingBooking.findFirst({
          where: {
            meetingDateStr: targetDateStr,
            status: { in: ["CONFIRMED", "WORK_IN_PROGRESS", "COMPLETED"] },
            id: { not: id },
          },
        });
        if (conflicting) {
          return { conflict: conflicting };
        }

        const oldDateStr = existingBooking.meetingDateStr;
        const isVerificationDrivenHold = Boolean(
          existingBooking.additionalNotes?.includes("Hold Request") ||
          existingBooking.additionalNotes?.includes("MTG:") ||
          existingBooking.verificationSheetId
        );
        const hasExistingParentMeeting = Boolean(
          existingBooking.additionalNotes?.includes("MTG:") || existingBooking.verificationSheetId
        );

        if (isVerificationDrivenHold && !hasExistingParentMeeting) {
          if (!updateFields.leaderId || !updateFields.state || !updateFields.district) {
            return {
              validationError:
                "Verification-driven Hold reassignment requires state, district, and leaderId to create and assign the parent Meeting.",
            };
          }
        }

        const preservedNotes = `${existingBooking.additionalNotes ? `${existingBooking.additionalNotes} | ` : ""}Originally requested: ${oldDateStr}`;

        let createdMeeting: any = null;
        if (updateFields.leaderId && updateFields.state && updateFields.district) {
          const leader = await tx.user.findUnique({
            where: { id: updateFields.leaderId },
            select: { id: true, name: true, role: true, isActive: true },
          });
          if (!leader || !leader.isActive || !["STATE_LEADER", "ZONE_LEADER", "COORDINATOR"].includes(leader.role)) {
            return {
              validationError: "Selected assignee must be an active State Leader, Zonal Leader, or Coordinator.",
            };
          }
            const year = new Date().getFullYear();
            const count = await tx.meeting.count();
            const refId = `MTG-${year}-${String(count + 1).padStart(5, "0")}-${Math.floor(100 + Math.random() * 900)}`;
            const initialStatus =
              leader.role === "COORDINATOR"
                ? "FORWARDED_TO_COORDINATOR"
                : "ASSIGNED_TO_LEADER";
            createdMeeting = await tx.meeting.create({
              data: {
                referenceId: refId,
                meetingDate: parsedTargetIST.date,
                organizerName: existingBooking.clientName,
                organizerPhone: existingBooking.phoneNumber !== "N/A" ? existingBooking.phoneNumber : null,
                state: updateFields.state,
                district: updateFields.district,
                meetingSession: targetSession || "Morning",
                travelMode: existingBooking.travelMode || "Car",
                stayLocation: existingBooking.stayLocation || null,
                createdById: user.id,
                currentAssigneeId: leader.id,
                currentAssigneeRole: leader.role,
                originalLeaderId: leader.id,
                status: initialStatus,
                remarks: reason || `Reassigned from Hold date ${oldDateStr}`,
              },
            });
            await tx.meetingAssignmentHistory.create({
              data: {
                meetingId: createdMeeting.id,
                newAssigneeId: leader.id,
                newRole: leader.role,
                assignedById: user.id,
                assignmentAction: "INITIAL_ADMIN_ASSIGNMENT",
                status: initialStatus,
                remarks: `Hold request from ${oldDateStr} assigned to ${targetDateStr}`,
              },
            });
            await tx.notification.create({
              data: {
                recipientId: leader.id,
                senderId: user.id,
                title: `New Meeting Assigned: ${refId}`,
                message: `Admin assigned a meeting for "${existingBooking.clientName}" on ${targetDateStr} (originally requested ${oldDateStr}).`,
              },
            });
        }

        const finalNotes = createdMeeting
          ? `MTG:${createdMeeting.referenceId} | ${preservedNotes}`
          : preservedNotes;

        const reassigned = await tx.meetingBooking.update({
          where: { id },
          data: {
            meetingId: createdMeeting?.id || existingBooking.meetingId || null,
            status: "WORK_IN_PROGRESS",
            meetingDateStr: targetDateStr,
            meetingDate: parsedTargetIST.date,
            meetingSession: targetSession,
            queuePosition: 0,
            additionalNotes: finalNotes,
          },
        });

        // Reindex remaining ON_HOLD queue on the originally requested date
        if (oldDateStr !== targetDateStr) {
          const remainingHolds = await tx.meetingBooking.findMany({
            where: { meetingDateStr: oldDateStr, status: "ON_HOLD" },
            orderBy: [{ queuePosition: "asc" }, { createdAt: "asc" }],
            select: { id: true },
          });
          for (let i = 0; i < remainingHolds.length; i++) {
            await tx.meetingBooking.update({
              where: { id: remainingHolds[i].id },
              data: { queuePosition: i + 1 },
            });
          }
        }

        await tx.meetingBookingAudit.create({
          data: {
            meetingBookingId: id,
            previousStatus: existingBooking.status,
            newStatus: "WORK_IN_PROGRESS",
            changedById: user.id,
            reason: reason || `Assigned available date ${targetDateStr} (Originally requested: ${oldDateStr})`,
          },
        });

        return { booking: reassigned, meeting: createdMeeting };
      }, { maxWait: 10000, timeout: 30000 });

      if (assignTx.validationError) {
        return NextResponse.json({ error: assignTx.validationError }, { status: 400 });
      }

      if (assignTx.conflict) {
        return NextResponse.json(
          { error: `Conflict: ${targetDateStr} already has an active meeting for "${assignTx.conflict.clientName}".` },
          { status: 409 }
        );
      }

      return NextResponse.json({
        message: `Hold request reassigned to ${targetDateStr} as Work In Progress.`,
        booking: assignTx.booking,
        meeting: assignTx.meeting,
      });
    }

    // 1. ACTION: CONFIRM (Manual booking confirmation; never bypasses Verification)
    if (action === "CONFIRM") {
      const isVerificationDriven = Boolean(
        existingBooking.verificationSheetId ||
        existingBooking.additionalNotes?.includes("Hold Request") ||
        existingBooking.additionalNotes?.includes("MTG:")
      );
      if (
        isVerificationDriven &&
        existingBooking.verificationSheet?.status !== "COMPLETED"
      ) {
        return NextResponse.json(
          {
            error:
              "Verification-driven meetings cannot be confirmed manually until final Admin approval of the Verification Form.",
          },
          { status: 400 }
        );
      }

      const targetSession = updateFields.meetingSession || existingBooking.meetingSession;
      const targetDateStr = updateFields.meetingDateStr || existingBooking.meetingDateStr;

      // Concurrency safe check within Prisma transaction with PostgreSQL advisory lock
      const result = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${targetDateStr}))`;

        const conflictingConfirmed = await tx.meetingBooking.findFirst({
          where: {
            meetingDateStr: targetDateStr,
            status: { in: ["CONFIRMED", "WORK_IN_PROGRESS", "COMPLETED"] },
            id: { not: id },
          },
        });

        if (conflictingConfirmed) {
          return { conflict: conflictingConfirmed };
        }

        const isReassignedDate = targetDateStr !== existingBooking.meetingDateStr;
        const parsedTargetIST = parseAuthoritativeDateIST(targetDateStr);
        const preservedNotes = isReassignedDate
          ? `${existingBooking.additionalNotes ? `${existingBooking.additionalNotes} | ` : ""}Originally requested: ${existingBooking.meetingDateStr}`
          : existingBooking.additionalNotes;

        const confirmedBooking = await tx.meetingBooking.update({
          where: { id },
          data: {
            status: "CONFIRMED",
            confirmedAt: new Date(),
            cancelledAt: null,
            cancelledReason: null,
            meetingSession: targetSession,
            meetingDateStr: targetDateStr,
            meetingDate: parsedTargetIST?.date || existingBooking.meetingDate,
            queuePosition: 0,
            additionalNotes: preservedNotes,
          },
        });

        await tx.meetingBookingAudit.create({
          data: {
            meetingBookingId: id,
            previousStatus: existingBooking.status,
            newStatus: "CONFIRMED",
            changedById: user.id,
            reason:
              reason ||
              (isReassignedDate
                ? `Reassigned from ${existingBooking.meetingDateStr} to ${targetDateStr} and confirmed`
                : "Administrator approved booking and converted to CONFIRMED"),
          },
        });

        return { booking: confirmedBooking };
      }, { maxWait: 10000, timeout: 30000 });

      if ((result as any).conflict) {
        const c = (result as any).conflict;
        return NextResponse.json(
          {
            error: `Conflict: ${targetSession} session on ${targetDateStr} already has an active meeting for "${c.clientName}" (${c.status}).`,
          },
          { status: 409 }
        );
      }

      const confirmed = (result as any).booking;
      return NextResponse.json({
        message: `Successfully confirmed meeting for ${confirmed.clientName}!`,
        booking: confirmed,
      });
    }

    // 2. ACTION: CANCEL (Cancel a Confirmed or Hold meeting)
    if (action === "CANCEL") {
      const cancelledBooking = await prisma.$transaction(async (tx) => {
        const updated = await tx.meetingBooking.update({
          where: { id },
          data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            cancelledReason: reason || "Meeting cancelled by administrator",
          },
        });

        await tx.meetingBookingAudit.create({
          data: {
            meetingBookingId: id,
            previousStatus: existingBooking.status,
            newStatus: "CANCELLED",
            changedById: user.id,
            reason: reason || "Meeting cancelled",
          },
        });

        return updated;
      }, { maxWait: 10000, timeout: 30000 });

      return NextResponse.json({
        message: `Meeting for ${cancelledBooking.clientName} has been cancelled. Associated Hold list clients can now be confirmed.`,
        booking: cancelledBooking,
      });
    }

    // 3. ACTION: HOLD (Move back to Hold queue)
    if (action === "HOLD") {
      const holdBooking = await prisma.$transaction(async (tx) => {
        const existingCount = await tx.meetingBooking.count({
          where: {
            meetingDateStr: existingBooking.meetingDateStr,
            meetingSession: existingBooking.meetingSession,
            status: "ON_HOLD",
            id: { not: id },
          },
        });

        const updated = await tx.meetingBooking.update({
          where: { id },
          data: {
            status: "ON_HOLD",
            queuePosition: existingCount + 1,
            holdReason: reason || existingBooking.holdReason,
          },
        });

        await tx.meetingBookingAudit.create({
          data: {
            meetingBookingId: id,
            previousStatus: existingBooking.status,
            newStatus: "ON_HOLD",
            changedById: user.id,
            reason: reason || "Moved to Hold list",
          },
        });

        return updated;
      }, { maxWait: 10000, timeout: 30000 });

      return NextResponse.json({
        message: `Booking for ${holdBooking.clientName} is now ON HOLD.`,
        booking: holdBooking,
      });
    }

    // 4. ACTION: UPDATE (Edit details, priority, notes)
    const updated = await prisma.$transaction(async (tx) => {
      const updatedRecord = await tx.meetingBooking.update({
        where: { id },
        data: {
          clientName: updateFields.clientName !== undefined ? updateFields.clientName : undefined,
          phoneNumber: updateFields.phoneNumber !== undefined ? updateFields.phoneNumber : undefined,
          email: updateFields.email !== undefined ? updateFields.email : undefined,
          meetingDateStr: updateFields.meetingDateStr !== undefined ? updateFields.meetingDateStr : undefined,
          meetingDate: updateFields.meetingDate !== undefined ? updateFields.meetingDate : undefined,
          meetingCity: updateFields.meetingCity !== undefined ? updateFields.meetingCity : undefined,
          meetingSession: updateFields.meetingSession !== undefined ? updateFields.meetingSession : undefined,
          travelMode: updateFields.travelMode !== undefined ? updateFields.travelMode : undefined,
          travelOtherDetails: updateFields.travelOtherDetails !== undefined ? updateFields.travelOtherDetails : undefined,
          stayLocation: updateFields.stayLocation !== undefined ? updateFields.stayLocation : undefined,
          additionalNotes: updateFields.additionalNotes !== undefined ? updateFields.additionalNotes : undefined,
          holdReason: updateFields.holdReason !== undefined ? updateFields.holdReason : undefined,
          priority: updateFields.priority !== undefined ? updateFields.priority : undefined,
          queuePosition: updateFields.queuePosition !== undefined ? Number(updateFields.queuePosition) : undefined,
        },
      });

      if (reason) {
        await tx.meetingBookingAudit.create({
          data: {
            meetingBookingId: id,
            previousStatus: existingBooking.status,
            newStatus: existingBooking.status,
            changedById: user.id,
            reason: `Details updated: ${reason}`,
          },
        });
      }

      return updatedRecord;
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      message: "Booking updated successfully",
      booking: updated,
    });
  } catch (error: any) {
    console.error("PATCH /api/admin/bookings/[id] error:", error);
    return NextResponse.json({ error: error.message || "Failed to update booking" }, { status: 500 });
  }
}

