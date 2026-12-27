import type { CallAttempt } from "@prisma/client";
import { prisma } from "./prisma";

export function providerStatus(raw: unknown) {
  switch (
    String(raw ?? "")
      .trim()
      .toLowerCase()
      .replace(/[- ]/g, "_")
  ) {
    case "completed":
      return "COMPLETED";
    case "busy":
      return "BUSY";
    case "failed":
      return "FAILED";
    case "no_answer":
    case "voicemail_detected":
      return "NO_ANSWER";
    case "canceled":
    case "cancelled":
      return "CANCELLED";
    case "in_progress":
      return "IN_PROGRESS";
    default:
      return null;
  }
}

export async function recordCall(old: CallAttempt, data: Partial<CallAttempt> & { status: string }) {
  const terminal = !["DISPATCHED", "IN_PROGRESS"].includes(old.status);
  if (terminal && data.status !== "COMPLETED") return false;
  const seconds = Number(data.duration);
  const duration = Math.max(
    old.duration || 0,
    Number.isSafeInteger(seconds) && seconds < 2147483648 ? seconds : 0,
  );
  return prisma.$transaction(async (tx) => {
    const updated = await tx.callAttempt.updateMany({
      where: { id: old.id, updatedAt: old.updatedAt, status: old.status },
      data: {
        status: data.status,
        duration,
        providerCallId: data.providerCallId || old.providerCallId,
        durationFormatted: duration > (old.duration || 0) ? data.durationFormatted : old.durationFormatted,
        recordingUrl: data.recordingUrl || old.recordingUrl,
        transcript: data.transcript || old.transcript,
        summary: data.summary || old.summary,
        sentiment: data.sentiment || old.sentiment,
        endedAt: old.endedAt || (data.status === "IN_PROGRESS" ? null : new Date()),
      },
    });
    if (!updated.count) throw new Error("Concurrent call update");
    if (data.status === "COMPLETED" && duration > 0) {
      await tx.verificationSheet.updateMany({
        where: { id: old.verificationSheetId, isCallLocked: false },
        data: {
          isCallLocked: true,
          callAnsweredAt: new Date(),
          callLockedReason: `Call answered (Call ID: ${data.providerCallId || old.id}, Duration: ${duration}s)`,
        },
      });
    }
    return true;
  });
}
