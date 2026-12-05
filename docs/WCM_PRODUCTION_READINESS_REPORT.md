# WCM Production Readiness Report

**Git Branch:** `feature/wcm-web-production-hardening`  
**Verification Status:** `scripts/regression-tests.ts` (9/9 passed), `tsc --noEmit` (0 errors), `npm run lint` (0 errors), `npm run build` (completed cleanly).

## Production Deployment Checklist
1. Set `BETTER_AUTH_SECRET` (strong random 32+ byte secret) in Vercel Environment Variables.
2. Set `DATABASE_URL` and `DIRECT_URL` (Neon PostgreSQL) in Vercel Environment Variables.
3. Set `OMNIDIM_WEBHOOK_SECRET` in Vercel and configure the same secret header in OmniDimension webhook settings (required in `NODE_ENV=production`).
4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel for media uploads.

5. Ensure `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS` is **unset** or `false` in production.
6. Confirm WhatsApp reminder scheduler/provider credentials if automated 2-day/1-day/6 PM IST reminders are enabled.

## Implemented Hardening & Workflow Alignment
- **Admin-Created Meeting-Driven Workflow:** Standalone report creation removed from Coordinator Dashboard, Verification, Attendance, and Evaluation pages/APIs; self-handle bypass disabled (`403 SELF_HANDLE_DISABLED`); 4-tier approval enforced; Attendance & Evaluation unlock only upon final Admin Verification approval.
- **Immediate Date Reservation & Hold Logic:** `POST /api/meetings` immediately reserves the IST scheduled date as `WORK_IN_PROGRESS` on `MeetingBooking`, checks date occupancy, and supports placing conflicting requests onto `ON_HOLD` (`holdIfOccupied`). `GET /api/admin/bookings` also synthesizes unbooked active `Meeting` rows so all scheduled meetings appear on the calendar immediately.
- **Square-Grid Monthly Calendar:** `CompletedVerificationsCalendar` displays `WORK_IN_PROGRESS`, `CONFIRMED`, `COMPLETED`, `ON_HOLD`, and `CANCELLED` directly inside the 7-column monthly grid (including compact village/travel/hold indicators on mobile `< sm` and status badges on desktop).
- **Dynamic Hierarchy & Leader Discovery:** Removed hardcoded `"Andhra Pradesh"` / `"Zone 3"` leaks from `eligible-leaders` and `eligible-coordinators`; `geographic-options` now queries dynamic `State`, `Zone`, and `District` tables; `GET /api/users/[id]` now selects `stateRef`, `district`, `districtRef`, and `parentZonalLeaderId`.
- **Security, Auth & Session Revocation:** Added `requireActiveSession` and role/geography guards across `v1/recording`, `calls/recording`, `webhooks/omnidimension`, `analytics/workload`, `admin/persons`, `admin/bookings`, `admin/meetings/[id]/full-history`, `notifications`, and `users/*`; revoked `Session` rows on user deactivation and password reset; fixed stale-cache bypass in `DashboardLayout` and added `Cache-Control: no-store` in `middleware.ts`.
- **Previous Meeting Preview & Calling Center:** Fixed `full-history` `sortOrder` crash, fixed `person-service` cross-phone merge bug, added live Previous Meeting Preview inside Admin Create Meeting, fixed Coordinator dashboard KPI status filters, fixed `MonthlySummary` Coordinator modal role prop, and enforced `isCallLocked` + `LOCKED` filter in Calling Center / Completed Verifications.

## Remaining Limitations / Pending Items
- **Optional Schema Additions (Deferred per no-prod-DB-change rule):** `User.address` and `User.bloodGroup` are not yet in `prisma/schema.prisma` (requiring an approved `prisma db push` / migration before adding columns). Existing `User.district` has been surfaced on `/profile`.
- **Live Browser E2E & Screenshots:** Executed via headless Chromium (`chrome-headless-shell` CDP) across all 4 roles (`ADMIN`, `STATE_LEADER`, `ZONE_LEADER`, `COORDINATOR`) and 6 viewports (`360x640`, `390x844`, `412x915`, `768x1024`, `1024x768`, `1440x900`). All 36 viewport checks passed with `overflow: false` and 0 console errors.
- **Isolated Acceptance, Concurrency & Migration Testing:** Verified against an isolated local PostgreSQL 17 database (`wcm_test`) with `migration.sql` applied (`address`, `blood_group`):
  - Profile `address`, `bloodGroup`, and `district` persisted across re-login.
  - Concurrent Admin `POST /api/meetings` calls for `2026-12-25` serialized via `pg_advisory_xact_lock` (`1x 201`, `1x 409`).
  - Hold reassignment (`ASSIGN_DATE`) enforced mandatory parent `Meeting` creation, reserved `2026-12-27` as `WORK_IN_PROGRESS`, preserved `Originally requested: 2026-12-25`, reindexed the Dec 25 Hold queue, and blocked direct `CONFIRM` bypass.
  - Complete 4-role Meeting lifecycle (`Admin -> Zone Leader -> Coordinator -> Verification (Reject + Resubmit + 4-Tier Approve -> CONFIRMED + Completed Verifications) -> Attendance & Evaluation (4-Tier Approve) -> Meeting COMPLETED & Calendar COMPLETED`) passed end-to-end.
  - Square-grid calendar cells verified at `157×157` px equal squares (`35` cells) with Dec 20, 25, and 27 test data.
- **Native App-Like UI/UX & Phase 1–2 Frontend Rebuild:**
  - Created `src/components/ui/app-primitives.tsx` (`AppPageHeader`, `AppSegmentedTabs`, and `createPortal`-backed `AppBottomSheet` at `z-[70]` above mobile bottom navigation).
  - Rebuilt Calendar (`completed-verifications-calendar.tsx`, `admin/calendar/page.tsx`) with uniform vector Lucide travel icons, integrated `aspect-square` day cells, fixed 2-token `"Village, District"` parsing (e.g. `"Amalapuram, Konaseema"` -> `"Amalapuram"`), and portaled mobile Date Details / Hold / Action sheets.
  - Applied `AppPageHeader`, `AppSegmentedTabs`, compact icon-only refresh actions, and sentence-case typography across Admin (`dashboard`, `meetings`, `previous-meetings`, `completed-verifications`, `calling-center`), State Leader (`dashboard`), Zonal Leader (`dashboard`), Coordinator (`dashboard`, `received-meetings`, `confirmations`, `verification`, `attendance`, `after-meeting`, `report/[id]`), `find-people`, `login`, and `form-tracking-table.tsx`.
  - Fixed tablet (`768px`–`1023px`) collapsed `72px` icon rail (`dashboard-layout.tsx`) and removed obstructive auto-popup PWA banner (`pwa-provider.tsx`).
  - Phase 1 & Final production-mode (`next start --port 3001`) screenshots inspected and verified via isolated headless Chromium (`--headless=new` CDP) against `wcm_test` PostgreSQL (with `20261204_add_user_address_blood_group/migration.sql` applied):
    - **11-Width & Landscape Verification (`320×568`, `360×640`, `390×844`, `412×915`, `640×800`, `667×375`, `767×1024`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`):** `overflow=false` on all 11 widths (`0` console errors), `isSquare=true` on Calendar cells (`43×43` at `320px` up to `200×200` at `1920px`).
    - **App Shell & Breakpoint Fix:** Verified `NotificationCenter` opens cleanly at `667px` (`640px–767px` gap resolved), `TabletNavigation` `72px` rail at `768px`, and `NavigationDrawer`/`AppBottomSheet`/`LogoutDialog` portaled above navigation.
    - **Calendar Refactor (`src/components/calendar/*`):** Verified independent status counts (`Work in Progress`, `Confirmed`, `Completed`, `On Hold`, `Cancelled`), `ReassignHoldSheet` (`ASSIGN_DATE`) with live date availability validation & `Originally requested` badge, expanded square-based Week View, and Dec 20/25/27 populated squares.
- **Database Concurrency & Hold Reassignment:** Added PostgreSQL `pg_advisory_xact_lock(hashtext(date))` in `POST /api/meetings`, `POST /api/admin/bookings`, `PATCH /api/admin/bookings/[id]`, and `syncBookingForVerification`.
- **Historical Data:** 1 historical orphan `MeetingReport` exists in the Neon DB and was intentionally preserved untouched.
