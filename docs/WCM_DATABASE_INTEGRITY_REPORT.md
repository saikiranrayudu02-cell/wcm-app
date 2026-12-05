# WCM Database Integrity Report (Read-Only Audit)

Executed via `npx tsx scripts/db-integrity-audit.ts` against the connected Neon PostgreSQL database:

- **Total Users:** `4` (`admin`, `coordinator`, `zoneleader`, `stateleader`)
- **Inactive Users:** `0`
- **Leaders/Coordinators Missing `stateId`:** `0` (all linked to `Andhra Pradesh` / `Zone 3` / `Konaseema`)
- **Total Meetings:** `0`
- **Total MeetingReports:** `1`
- **Orphan MeetingReports (no parent `Meeting`):** `1` *(historical record preserved untouched per non-destructive policy)*
- **Total Bookings:** `0`
- **Completed Verifications:** `0`
- **Answered Calls:** `0`

## Rollback & Migration Strategy
- No destructive schema changes or data deletions were performed.
- Historical orphan report remains readable; new standalone report creation is blocked at the API layer.
