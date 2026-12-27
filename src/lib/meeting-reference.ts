import type { Prisma } from "@prisma/client";
import { formatDateIST } from "./date-ist";
export async function nextMeetingReference(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(176315, 1)`;
  const prefix = "MTG-" + formatDateIST(new Date()).slice(0, 4) + "-";
  const [row] = await tx.$queryRaw<{ last: bigint }[]>`
    SELECT coalesce(max(substring(reference_id from '^MTG-[0-9]{4}-([0-9]{1,15})')::bigint), 0) AS last
    FROM meetings WHERE reference_id LIKE ${prefix + "%"}`;
  return prefix + String(BigInt(row.last) + BigInt(1)).padStart(5, "0");
}
