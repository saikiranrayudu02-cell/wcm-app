# WCM Calendar & Date Validation

- **Authoritative Scheduled Date:** `src/lib/booking-sync.ts` resolves `Meeting.meetingDate` first, then `VerificationSheet.meetingDates`, using `parseAuthoritativeDateIST()` (`Asia/Kolkata`, `+05:30`). `approvedAt`, `submittedAt`, and `createdAt` are never substituted for the scheduled meeting date.
- **IST Date-Only Handling:** `src/lib/date-ist.ts` uses `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })` and anchors `YYYY-MM-DD` strings to `T00:00:00+05:30` to prevent UTC off-by-one-day shifts.
- **Read-Only Calendar GET:** `GET /api/admin/bookings` is strictly read-only (`syncVerificationSheetsToBookings` removed from GET).
- **Confirmation Status:** Verification submission creates/updates `ON_HOLD`; only final Admin Verification approval (`COMPLETED`) confirms the booking (`CONFIRMED`).
