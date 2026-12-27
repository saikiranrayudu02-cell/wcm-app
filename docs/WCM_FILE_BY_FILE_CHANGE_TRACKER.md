# WCM File-by-File Change Tracker (93 Package Files + Local Hardening)

- **Total WCM-Complete tracked files:** 93
- **Exact match to WCM-Complete final snapshot:** 59
- **Merged with preserved Phase 1 / iPad Parity customizations:** 34
- **Deleted files:** 0

| File Path | Early | Audit | Implementation Status | Verification & Notes |
|---|---|---|---|---|
| `.env.example` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `README.md` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `capacitor.config.ts` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `docs/WCM_SEVEN_PHASE_REPORT.md` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `ios/App/App/AppDelegate.swift` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `ios/App/CapApp-SPM/Package.swift` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `package.json` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `prisma/migrations/20261201_initial/migration.sql` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `prisma/migrations/20261224_booking_index/migration.sql` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `prisma/schema.prisma` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `scripts/isolated-workflow.ts` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `scripts/regression-tests.ts` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/admin/dashboard/page.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/admin/meetings/page.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/admin/bookings/[id]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/admin/bookings/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/calls/sync/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/confirmations/[id]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/media/file/[id]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/media/upload/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/meetings/[id]/attachments/[attachmentId]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/meetings/[id]/forward/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/meetings/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/notifications/devices/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/notifications/reminders/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/notifications/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/reports/[id]/review/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/reports/[id]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/reports/[id]/submit/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/reports/after-meeting/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/reports/attendance/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/reports/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/reports/verification/route.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/api/users/[id]/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/users/profile/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/api/webhooks/omnidimension/route.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/coordinator/confirmations/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/coordinator/dashboard/page.tsx` | Changed | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/coordinator/received-meetings/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/find-people/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/globals.css` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/login/page.tsx` | Changed | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/mobile.css` | New | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/app/profile/page.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/state-leader/assigned-meetings/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/state-leader/dashboard/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/zone-leader/assigned-meetings/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/app/zone-leader/dashboard/page.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/calendar/AddHoldSheet.tsx` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/calendar/CalendarDayCell.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/calendar/CompletedVerificationsCalendar.tsx` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/calendar/DateDetailsSheet.tsx` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/calendar/utils.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/create-user-modal.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/documents/DocumentMediaGallery.tsx` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/documents/DocumentVideoUploader.tsx` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/documents/MinistryDocumentPrimitives.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/documents/SubmittedDocumentView.tsx` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/edit-user-modal.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/form-tracking-modal.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/form-tracking-table.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/forms/AttendanceForm.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/forms/EvaluationForm.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/forms/MeetingWorkspace.tsx` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/forms/VerificationForm.tsx` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/geographic-filter-bar.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/leader-meeting-action-modal.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/media-uploader.tsx` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/meeting-review-modal.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/people-directory.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/shell/AppShell.tsx` | Changed | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/shell/MobileBottomNavigation.tsx` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/shell/MobileHeader.tsx` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/shell/NavigationDrawer.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/shell/NotificationCenter.tsx` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/ui/app-primitives.tsx` | Changed | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/components/ui/bottom-sheet.tsx` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/components/ui/dashboard-overview.tsx` | New | — | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/lib/analytics-engine.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/booking-sync.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/call-state.ts` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/date-ist.ts` | Changed | — | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/form-schemas.ts` | Changed | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/media-sync.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/lib/meeting-reference.ts` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/meeting-workflow.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/lib/native/native-notification-manager.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/lib/notifications/push-notification-service.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/person-service.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/report-state.ts` | — | New | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `src/lib/storage.ts` | — | Changed | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
| `src/store/ui-store.ts` | — | Changed | MATCHES_FINAL | Identical to WCM-Complete final snapshot |
| `vercel.json` | — | New | MERGED_WITH_CUSTOM | Merged WCM-Complete changes while preserving Universal APK/iPad parity and/or Phase 1 security hardening |
