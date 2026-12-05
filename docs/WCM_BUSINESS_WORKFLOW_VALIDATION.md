# WCM Business Workflow & Calendar Validation

## Workflow Enforcement
- **Admin Meeting Creation:** Only `ADMIN` can create Meetings (`POST /api/meetings`).
- **Self-Handle Disabled:** `POST /api/meetings/[id]/self-handle` returns `403 SELF_HANDLE_DISABLED`; `leader-meeting-action-modal.tsx` forwards directly to authorized Coordinators. Historical `SELF_HANDLED_BY_LEADER` records remain readable.
- **Parent Meeting Validation:** `POST /api/reports/create` and `POST /api/reports/verification` require a valid parent Meeting assigned to the submitting Coordinator.
- **Strict 4-Tier Approval Chain:** `Coordinator (SUBMITTED)` → `Zone Leader (FORWARDED_TO_STATE)` → `State Leader (FORWARDED_TO_ADMIN)` → `Admin (COMPLETED)`. Stage-skipping is blocked and guarded by atomic `updateMany`.
- **3-Form Completion:** `Meeting.status = COMPLETED` and `MeetingReport.status = APPROVED` occur atomically only when Verification, Attendance, and Evaluation are all `COMPLETED`.

## Calendar & IST Date Integrity
- `src/lib/date-ist.ts` anchors date-only strings (`YYYY-MM-DD`) and `Date` objects to `Asia/Kolkata` (`+05:30`), preventing UTC off-by-one-day shifts.
- `GET /api/admin/bookings` is strictly read-only.
- `src/lib/booking-sync.ts` uses `Meeting.meetingDate` (authoritative scheduled date) and only marks `CONFIRMED` on final Admin Verification approval.
