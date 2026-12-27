import { prisma } from "@/lib/prisma";

// Read-only across every path, including old retry entries. No persisted data or IDs leave the DB.
export async function mediaInventory(hours = 168) {
  const retentionHours = Number.isFinite(hours) ? Math.min(87600, Math.max(24, hours)) : 168;
  const cutoff = new Date(Date.now() - retentionHours*3600000);
  const [row] = await prisma.$queryRaw<{unlinked:number; agedDrafts:number; missing:number; pending:number}[]>`
    WITH refs AS (
      SELECT storage_path FROM verification_media
      UNION SELECT storage_path FROM evaluation_media
      UNION SELECT storage_path FROM meeting_attachments
    )
    SELECT count(*) FILTER (WHERE r.storage_path IS NULL)::int AS unlinked,
      count(*) FILTER (WHERE r.storage_path IS NULL AND split_part(s.storage_path,'/',2) ~ '^draft_'
        AND s.created_at < ${cutoff})::int AS "agedDrafts",
      count(*) FILTER (WHERE s.id IS NULL)::int AS missing,
      (SELECT count(*)::int FROM pending_media_cleanups) AS pending
    FROM stored_media s FULL JOIN refs r USING (storage_path)`;
  return {...row,retentionHours,dryRun:true,deleted:0};
}
