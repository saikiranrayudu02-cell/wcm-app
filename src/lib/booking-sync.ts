import { parseAuthoritativeDateIST } from "@/lib/date-ist";

export async function syncBookingForVerification(
  tx: any,
  params: {
    verificationSheet: any;
    meetingReport: { id: string; reportId: string };
    parentMeeting?: { meetingDate?: Date | string | null } | null;
    actorId: string;
    isApproved: boolean;
  }
) {
  const { verificationSheet, meetingReport, parentMeeting, actorId, isApproved } =
    params;

  // Authoritative scheduled date: Parent Admin Meeting.meetingDate first, then verificationSheet.meetingDates.
  // Never substitute approvedAt, submittedAt, or createdAt.
  const resolved =
    parseAuthoritativeDateIST(parentMeeting?.meetingDate) ||
    parseAuthoritativeDateIST(verificationSheet.meetingDates);

  if (!resolved) {
    return null;
  }

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${resolved.dateStr}))`;

  let existing = await tx.meetingBooking.findFirst({
    where: { verificationSheetId: verificationSheet.id },
  });

  // Also check if an Admin-created Meeting already reserved a WORK_IN_PROGRESS booking
  if (!existing && (parentMeeting as any)?.referenceId) {
    existing = await tx.meetingBooking.findFirst({
      where: {
        additionalNotes: { contains: `MTG:${(parentMeeting as any).referenceId}` },
      },
    });
  }

  if (!existing) {
    return await tx.meetingBooking.create({
      data: {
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
        additionalNotes: `Synced from Verification Report ${meetingReport.reportId}`,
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
      verificationSheetId: verificationSheet.id,
      clientName: verificationSheet.convenerName || existing.clientName,
      phoneNumber: verificationSheet.contactNumber || existing.phoneNumber,
      meetingDate: resolved.date,
      meetingDateStr: resolved.dateStr,
      meetingCity: verificationSheet.stateDistrictCity || existing.meetingCity,
      meetingSession:
        verificationSheet.meetingSession || existing.meetingSession,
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
