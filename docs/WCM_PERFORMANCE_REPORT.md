# WCM Performance Report

## Measured Optimizations
- **Single-Tap Login:** Removed redundant `authClient.getSession()` round-trip when `signIn` response already includes `user`, removed unnecessary login success toast, prevented double-submit, and switched to `router.replace()`.
- **Skeleton Loaders:** Added `PageSkeleton` and `CardListSkeleton` in `src/components/ui/skeleton.tsx` replacing blocking spinners in `dashboard-layout.tsx`, `coordinator/dashboard/page.tsx`, and `admin/calling-center/page.tsx`.
- **Read-Only Calendar GET:** Removed database write operations (`syncVerificationSheetsToBookings`) from `GET /api/admin/bookings`.
- **Production Build Output:** `npm run build` completed in ~19s (`Compiled successfully in 4.0s`, `28/28` static pages generated, shared JS chunk `103 kB`).
