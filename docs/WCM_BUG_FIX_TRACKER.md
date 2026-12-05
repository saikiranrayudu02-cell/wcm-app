# WCM Bug Fix Tracker

| ID | Description | Root Cause | Correction | Verification |
| :--- | :--- | :--- | :--- | :--- |
| WCM-01 | Deactivated users could keep using active sessions | `middleware.ts` and API routes did not check DB `isActive` | Added `requireActiveSession()`, Better Auth `session.create.before` hook, and `middleware.ts` `isActive === false` redirect | `tsc`, `lint`, `build` passed |
| WCM-02 | Admin could approve forms skipping Zone/State review | `review/route.ts` had no `FORWARDED_TO_ADMIN` check for `ADMIN` | Enforced `currentFormStatus === "FORWARDED_TO_ADMIN"` + atomic `updateMany` | `tsc`, `lint`, `build` passed |
| WCM-03 | Leaders could bypass Coordinators via Self-Handle | `/api/meetings/[id]/self-handle` and modal allowed self-handle | Disabled endpoint (`403`) and removed Option A from `leader-meeting-action-modal.tsx` | `tsc`, `lint`, `build` passed |
| WCM-04 | Coordinators could create standalone reports | `reports/create` and `verification` allowed missing `meetingId` | Required valid Admin-created `Meeting` assigned to Coordinator | `tsc`, `lint`, `build` passed |
| WCM-05 | Calendar GET mutated DB and used `approvedAt` | `bookings/route.ts` ran `syncVerificationSheetsToBookings` on GET | Removed GET sync; created `date-ist.ts` and `booking-sync.ts` using `Meeting.meetingDate` | `regression-tests.ts` (6/6) |
| WCM-06 | Verification submit marked booking `CONFIRMED` | `verification/route.ts` set `status: submit ? "CONFIRMED" : "ON_HOLD"` | Submit keeps `ON_HOLD`; only Admin `COMPLETED` confirms booking | `tsc`, `lint`, `build` passed |
| WCM-07 | Arbitrary `storagePath` deletion & IDOR upload | `media/upload/route.ts` lacked ownership checks | Added `canUserAccessReport` on POST and DB ownership check on DELETE | `tsc`, `lint`, `build` passed |
| WCM-08 | Webhook lacked auth and defaulted unknown to `COMPLETED` | `omnidimension/route.ts` had no secret check and defaulted `COMPLETED` | Added `OMNIDIM_WEBHOOK_SECRET` check, ignored unknown statuses, removed phone-only fallback | `tsc`, `lint`, `build` passed |
| WCM-09 | Unapproved reports leaked into Completed Verifications | `verifications/completed/route.ts` used `OR` on `approvedAt`/`status` | Restricted strictly to `status: "COMPLETED"` | `tsc`, `lint`, `build` passed |
| WCM-10 | Demo credentials exposed on production login | `login/page.tsx` always rendered demo buttons | Gated behind `NODE_ENV !== "production"` or `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === "true"` | `tsc`, `lint`, `build` passed |
| WCM-11 | Password trimmed; redundant `getSession` on login | `login/page.tsx` trimmed password & called extra `getSession()` | Removed `.trim()` on password, guarded double-submit, used `router.replace()` | `tsc`, `lint`, `build` passed |
| WCM-12 | Meeting not marked `COMPLETED` on 3-form approval | `review/route.ts` didn't check all 3 forms | Transactional check of Verification + Attendance + Evaluation `COMPLETED` -> `Meeting.status = COMPLETED` & `MeetingReport.status = APPROVED` | `tsc`, `lint`, `build` passed |
| WCM-13 | Drafts counted in Monthly Summary | `monthly-summary/route.ts` included any non-null form | Excluded `DRAFT` and required `APPROVED` / `COMPLETED` | `tsc`, `lint`, `build` passed |
| WCM-14 | Forms editable after submission/approval | `verification`, `attendance`, `after-meeting` POST lacked status guard | Blocked Coordinator edits when status is `SUBMITTED`/`FORWARDED_TO_*`/`COMPLETED` | `tsc`, `lint`, `build` passed |
