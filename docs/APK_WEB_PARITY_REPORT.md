# WCM Mission & Outreach — Android APK to Web Application Parity Report

**Architecture Baseline:** Single shared Next.js 15 + React 19 + TypeScript codebase (`org.wcm.outreach`, Android `versionCode 2` / `versionName "1.1"`). The Android APK loads the hosted Next.js application via Capacitor (`capacitor.config.ts` `server.url`, default `https://wcm-app-six.vercel.app`, overridable via `CAPACITOR_SERVER_URL`).

---

## 1. Inventory Summary
- **Total Next.js Routes Discovered:** 21 (`src/app/**/page.tsx`)
  - Public / Shared: `/`, `/login`, `/profile`, `/find-people`
  - Admin (6): `/admin/dashboard`, `/admin/meetings`, `/admin/calendar`, `/admin/completed-verifications`, `/admin/calling-center`, `/admin/previous-meetings`
  - State Leader (2): `/state-leader/dashboard`, `/state-leader/assigned-meetings`
  - Zone Leader (2): `/zone-leader/dashboard`, `/zone-leader/assigned-meetings`
  - Coordinator (7): `/coordinator/dashboard`, `/coordinator/received-meetings`, `/coordinator/verification`, `/coordinator/attendance`, `/coordinator/after-meeting`, `/coordinator/confirmations`, `/coordinator/report/[id]`
- **Core Shared Component Suites Audited:** AppShell (`MobileHeader`, `MobileBottomNavigation`, `NavigationDrawer`, `NotificationCenter`, `LogoutDialog`), `DashboardOverview`, `CalendarMonthGrid` / `CalendarDayCell` / `CompletedVerificationsCalendar`, Digital Document System (`MinistryDocumentPrimitives`, `SubmittedDocumentView`, `DocumentMediaGallery`, `DocumentVideoPlayer`, `DocumentVideoUploader`, `VerificationForm`, `AttendanceForm`, `EvaluationForm`, `MeetingWorkspace`), Ministry Intelligence Analytics (`monthly-summary.tsx`, `AnalyticsHeader`, `AnalyticsFilterSheet`, `AnalyticsExportDialog`, 6 section modules), `FormTrackingTable` / `FormTrackingModal`, `MeetingReviewModal`, `NativeBridgeProvider`, `AppPermissionsAndDiagnostics`, and `src/lib/native/*`.

---

## 2. APK-to-Web Parity Matrix

| Feature / Area | Roles | APK | Web | Classification | Implementation / Notes |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **App Shell, Bottom Dock, Drawer, Header** | All 4 | Yes | Yes | `IDENTICAL` | Shared `AppShell`, `MobileBottomNavigation`, `mobile.css` (`< 48rem`) |
| **Four-Role Dashboards & Banner Counts** | All 4 | Yes | Yes | `IDENTICAL` | Shared `DashboardOverview` + role pages |
| **Calendar & Hold Queue & Village Typography** | All 4 | Yes | Yes | `IDENTICAL` | Shared `CalendarDayCell` (`max-md` typography preserved) & booking APIs |
| **Digital Document Forms (49 Properties)** | Coord / Leaders / Admin | Yes | Yes | `IDENTICAL` | Shared `VerificationForm`, `AttendanceForm`, `EvaluationForm`, `SubmittedDocumentView` |
| **Photo Gallery, Lightbox, Video Player** | Coord / Leaders / Admin | Yes | Yes | `IDENTICAL` | Shared `DocumentMediaGallery` (`Camera` on Android, `<input capture>` on Web) & `DocumentVideoPlayer` (`206` Range) |
| **Ministry Intelligence Analytics & Exports** | All 4 | Yes | Yes | `IDENTICAL` | Shared `MonthlySummary` + `saveOrShareBinaryFile` (Native Share Sheet / Web Share API + `<a download>`) |
| **AI Calling Center & Admin Modules** | Admin | Yes | Yes | `IDENTICAL` | Shared `/admin/calling-center`, `/admin/meetings`, `/admin/users` |
| **Profile & Preferences** | All 4 | Yes | Yes | `IDENTICAL` | Shared `/profile` with Light/Dark/System theme & PWA install |
| **App Permissions Center (Notifications & Camera)** | All 4 | Yes | Yes | `IDENTICAL` *(Fixed)* | Added Web `Notification.permission` + `navigator.permissions` / `getUserMedia` probing in `native-notification-manager.ts`, `native-media.ts`, and `AppPermissionsAndDiagnostics.tsx` |
| **Attachment Share Action** | All 4 | Yes | Yes | `IDENTICAL` *(Fixed)* | Added **Share** button in `SubmittedDocumentView.tsx` using `saveOrShareBinaryFile({ preferShare: true })` |
| **Haptic Feedback** | All 4 | Yes | Yes | `IDENTICAL` *(Fixed)* | Added `navigator.vibrate` web fallback in `native-downloads.ts` |
| **App Resume Notification Refresh** | All 4 | Yes | Yes | `IDENTICAL` *(Fixed)* | Added `visibilitychange` + `window.focus` listener on Web in `NativeBridgeProvider.tsx` |
| **PWA Service Worker Cache & Notification Click** | Web / PWA | N/A | Yes | `IDENTICAL` *(Fixed)* | Bumped `CACHE_NAME` to `wcm-outreach-pwa-v5` and added `notificationclick` handler in `public/sw.js` |
| **Closed-App Background Push Notifications** | All 4 | Yes (FCM) | Partial | `BROWSER LIMITATION` | In-app notifications & foreground `new Notification()` work on Web; closed-app Web Push requires `NEXT_PUBLIC_FIREBASE_VAPID_KEY` + Web Push subscription (not yet provisioned). |
| **Large Video Upload (> 4.5 MB on Vercel)** | Coord | Same | Same | `BROWSER LIMITATION` | Shared hosting limit (`4.5 MB` Vercel serverless payload cap); requires external direct-to-object-storage presigned upload. |
| **Android Hardware Back Button** | All 4 | Yes | N/A | `NATIVE PLATFORM DEPENDENCY` | Browser uses native browser back history + `Escape` dialog dismissal. |

---

## 3. Verification Summary
- `npx tsc --noEmit`: `0`
- `npm run lint`: `0`
- `npm test` (`scripts/regression-tests.ts`): `0` (`10/10` passed)
- `npm run build`: `0` (`28/28` routes)
- `scripts/workflow-acceptance-tests.ts`: `0` (`12/12` passed on isolated `wcm_e2e`)
- `verify-parity.ts`: `0` (All 4 roles passed `320`, `360`, `390`, `412`, `768`, `1024`, `1280`, `1440`, `1920` px with `0` horizontal overflow + Profile App Permissions & Diagnostics + Dark Mode)

---

## 4. Deployment & APK Guidance
- **Required Env Vars (Names Only):** `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `CRON_SECRET`, `OMNIDIM_API_KEY`, `OMNIDIM_AGENT_ID`, `OMNIDIM_WEBHOOK_SECRET`, `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS`. *(Optional for future closed-app Web Push: `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.)*
- **Is a New APK Required?** **No** — `capacitor.config.ts` loads the remote Next.js deployment (`https://wcm-app-six.vercel.app`), so deploying these changes to Vercel automatically updates both Web browsers and the existing APK (after `public/sw.js` `wcm-outreach-pwa-v5` cache refresh).
