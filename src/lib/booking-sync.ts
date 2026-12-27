import { parseAuthoritativeDateIST } from "@/lib/date-ist";

export async function syncBookingForVerification(
  tx: any,
  params: {
    verificationSheet: any;
    meetingReport: { id: string; reportId: string };
    parentMeeting?: {
      id?: string;
      referenceId?: string;
      meetingDate?: Date | string | null;
      status?: string | null;
    } | null;
    actorId: string;
    isApproved: boolean;
  }
) {
  const { verificationSheet, meetingReport, parentMeeting, actorId, isApproved } = params;

  // Authoritative scheduled date: Parent Admin Meeting.meetingDate first, then verificationSheet.meetingDates.
  // Never substitute approvedAt, submittedAt, or createdAt.
  const resolved =
    parseAuthoritativeDateIST(parentMeeting?.meetingDate) ||
    parseAuthoritativeDateIST(verificationSheet.meetingDates);

  if (!resolved) {
    return null;
  }

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${resolved.dateStr}))`;

  // 1. Prefer direct authoritative parent Meeting.id linkage
  let existing = parentMeeting?.id
    ? await tx.meetingBooking.findFirst({
        where: { meetingId: parentMeeting.id },
      })
    : null;

  // 2. Fallback to verificationSheetId linkage
  if (!existing) {
    existing = await tx.meetingBooking.findFirst({
      where: { verificationSheetId: verificationSheet.id },
    });
  }

  // 3. Fallback to legacy MTG:<referenceId> marker
  if (!existing && parentMeeting?.referenceId) {
    existing = await tx.meetingBooking.findFirst({
      where: {
        additionalNotes: { startsWith: `MTG:${parentMeeting.referenceId} |` },
      },
    });
  }

  if (!existing) {
    return await tx.meetingBooking.create({
      data: {
        meetingId: parentMeeting?.id || null,
        verificationSheetId: verificationSheet.id,
        clientName:
          verificationSheet.convenerName ||
          verificationSheet.churchMinistryName ||
          "Outreach Client",
        phoneNumber: verificationSheet.contactNumber || "N/A",
        meetingDate: resolved.date,
        meetingDateStr: resolved.dateStr,
        meetingCity: verificationSheet.stateDistrictCity || "Location",
        meetingSession: verificationSheet.meetingSession || "Morning",
        travelMode: verificationSheet.travelMode || null,
        travelOtherDetails: verificationSheet.travelOtherDetails || null,
        stayLocation: verificationSheet.stayLocation || null,
        additionalNotes: parentMeeting?.referenceId
          ? `MTG:${parentMeeting.referenceId} | Synced from Verification Report ${meetingReport.reportId}`
          : `Synced from Verification Report ${meetingReport.reportId}`,
        priority: "HIGH",
        queuePosition: 1,
        status: isApproved ? "CONFIRMED" : "WORK_IN_PROGRESS",
        confirmedAt: isApproved ? new Date() : null,
        createdById: actorId,
      },
    });
  }

  const nextStatus =
    existing.status === "CANCELLED"
      ? "CANCELLED"
      : existing.status === "COMPLETED"
      ? "COMPLETED"
      : isApproved
      ? "CONFIRMED"
      : existing.status;

  return await tx.meetingBooking.update({
    where: { id: existing.id },
    data: {
      meetingId: existing.meetingId || parentMeeting?.id || null,
      verificationSheetId: verificationSheet.id,
      clientName: verificationSheet.convenerName || existing.clientName,
      phoneNumber: verificationSheet.contactNumber || existing.phoneNumber,
      meetingDate: resolved.date,
      meetingDateStr: resolved.dateStr,
      meetingCity: verificationSheet.stateDistrictCity || existing.meetingCity,
      meetingSession: verificationSheet.meetingSession || existing.meetingSession,
      travelMode: verificationSheet.travelMode ?? existing.travelMode,
      travelOtherDetails:
        verificationSheet.travelOtherDetails ?? existing.travelOtherDetails,
      stayLocation: verificationSheet.stayLocation ?? existing.stayLocation,
      status: nextStatus,
      confirmedAt:
        isApproved && !existing.confirmedAt ? new Date() : existing.confirmedAt,
    },
  });
}
