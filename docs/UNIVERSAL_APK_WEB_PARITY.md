# WCM Mission & Outreach — Universal APK UI, Layout & Functionality Parity

## 1. Root Cause of iPad & Web Discrepancies

Because the Android APK (`org.wcm.outreach` via Capacitor `server.url: https://wcm-app-six.vercel.app`) loads the same Next.js web application inside a `360px–412px` mobile WebView, **Apple iPad (`768px–1366px`)** and desktop browsers diverged from the APK due to:

1. **Shell Replacement at `md:` (`768px`) and `lg:` (`1024px`)**:
   - `AppShell.tsx` hid `MobileHeader` (`md:hidden`) and `MobileBottomNavigation` (`md:hidden`) at `>= 768px`, swapping in `TabletNavigation` (`72px` icon rail) at `768px–1023px` and `DesktopSidebar` (`w-64`) at `>= 1024px`.
   - `NotificationCenter.tsx` swapped `AppBottomSheet` (`md:hidden`) for a fixed top-right popover (`hidden md:block`).
2. **APK Visual Identity Gated to `< 48rem` (`< 768px`)**:
   - All APK styling in `src/app/mobile.css` (floating pill `.mobile-tabbar`, `.dashboard-banner` hero gradient, `.dashboard-counts` 3-metric overlapping strip, `.role-dashboard > .app-tabs` segmented card tabs, `.account-screen`, `.meeting-workspace .document-actions`) was wrapped inside `@media screen and (width < 48rem)`.
   - `DashboardOverview` (`src/components/ui/dashboard-overview.tsx`) used `md:contents` and `md:hidden` on its SVG wave/sun banner and 3-metric `<dl>`, causing Admin, State Leader, and Zonal Leader dashboards to lose their 3-metric count strip on iPad and desktop.
3. **Component-Level Breakpoint & iPadOS Detection Gaps**:
   - `DocumentMediaGallery.tsx` hid the **Camera** button with `sm:hidden` (`>= 640px`), making it unavailable on iPad Safari and web.
   - `AnalyticsHeader.tsx` hid the reporting period and `lastUpdated` timestamp on `< 640px` (`hidden sm:flex`).
   - `CalendarDayCell.tsx` used `max-md:` overrides on village/town typography.
   - `globals.css` scoped `16px` input auto-zoom prevention to `max-width: 768px` instead of covering touch iPads up to `1024px` (`@media (pointer: coarse), screen and (max-width: 1024px)`).
   - `AppSegmentedTabs` (`app-primitives.tsx`) gated active-tab auto-scrolling on `matchMedia("(width < 48rem)")` instead of `el.scrollWidth > el.clientWidth`.
   - `PullToRefresh` (`pull-to-refresh.tsx`) hid its refresh indicator with `md:hidden`.
   - `pwa-provider.tsx` checked `maxTouchPoints > 1` with `navigator.platform === "MacIntel"` for iPadOS Desktop Mode.

---

## 2. Implemented Parity Architecture

| Area | File(s) | Change | Parity Status |
|---|---|---|---|
| **Unified Application Shell** | [AppShell.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/shell/AppShell.tsx) | Removed `DesktopSidebar` and `TabletNavigation` shell swaps; `MobileHeader`, `NavigationDrawer`, and `MobileBottomNavigation` now render consistently across all viewports inside a centered `max-w-[1440px]` frame with `pb-[calc(5.5rem+var(--sab))]` dock clearance. | IDENTICAL |
| **Header & Bottom Dock** | [MobileHeader.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/shell/MobileHeader.tsx), [MobileBottomNavigation.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/shell/MobileBottomNavigation.tsx) | Removed `md:hidden` so the APK header and floating pill bottom dock remain visible on iPad portrait/landscape and desktop (`max-w-[560px]` centered dock). | IDENTICAL |
| **Notifications** | [NotificationCenter.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/shell/NotificationCenter.tsx) | Replaced `md:hidden` / `hidden md:block` split with unified `AppBottomSheet` across all viewports. | IDENTICAL |
| **Dashboard Hero & Counts** | [dashboard-overview.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/ui/dashboard-overview.tsx), [page.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/app/coordinator/dashboard/page.tsx) | Removed `md:contents` and `md:hidden` so the WCM gradient hero banner, decorative SVG, and 3-metric count strip render on all devices; removed Coordinator's redundant `meeting-stats hidden md:grid` fallback. | IDENTICAL |
| **APK Design System** | [mobile.css](file:///Users/maggi/Downloads/wcm-outreach-main/src/app/mobile.css), [globals.css](file:///Users/maggi/Downloads/wcm-outreach-main/src/app/globals.css) | Promoted core `.mobile-toolbar`, `.mobile-tabbar`, `.dashboard-banner`, `.dashboard-counts`, `.role-dashboard > .app-tabs`, `.contact-rows`, `.report-cards`, `.account-screen`, and `.sticky-action-bar` rules out of `@media screen and (width < 48rem)` while keeping narrow-screen `100dvh` full-bleed overrides scoped to `< 48rem` and adapting multi-column grids cleanly on `>= 48rem`. Extended `16px` input font-size rule to `@media (pointer: coarse), screen and (max-width: 1024px)`. | IDENTICAL |
| **Media & Camera** | [DocumentMediaGallery.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/documents/DocumentMediaGallery.tsx) | Removed `sm:hidden` from the Camera button so iPad Safari, tablets, and web users retain direct camera capture alongside Add Photos. | IDENTICAL |
| **Calendar & Analytics** | [CalendarDayCell.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/calendar/CalendarDayCell.tsx), [AnalyticsHeader.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/analytics/AnalyticsHeader.tsx) | Standardized bold village typography across all breakpoints and removed `hidden sm:flex` from `AnalyticsHeader` period/timestamp metadata. | IDENTICAL |
| **Tabs & Pull-to-Refresh** | [app-primitives.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/ui/app-primitives.tsx), [pull-to-refresh.tsx](file:///Users/maggi/Downloads/wcm-outreach-main/src/components/ui/pull-to-refresh.tsx) | Enabled `AppSegmentedTabs` auto-scroll whenever `scrollWidth > clientWidth` and removed `md:hidden` on `PullToRefresh`. | IDENTICAL |

---

## 3. Native-Only Capabilities (Preserved)

The following capabilities remain gated by `isCapacitorNative()` / `isNativeAndroid()` (`src/lib/native/platform.ts`) because browsers do not expose native Android OS APIs, with standard web fallbacks where applicable:
- Native FCM device registration & Android notification channels (`NativeBridgeProvider`, `native-notification-manager.ts`).
- Native Android status/navigation bar color sync (`CapacitorSystemBarsSync`).
- Native Android camera plugin (`captureNativePhoto()`), falling back to `<input type="file" accept="image/*" capture="environment">` on iPad/web.
- Native permissions diagnostics panel (`AppPermissionsAndDiagnostics`).

---

## 4. Verification & Limitations

- **Verified locally after final edits**:
  - `npx tsc --noEmit` (exit code 0)
  - `npm run lint` (exit code 0)
  - `npm test` (`scripts/regression-tests.ts`: 10/10 passed; `scripts/apk-parity-tests.ts`: 8/8 passed)
  - `npm run build` (`prisma generate && next build`, 28/28 static pages compiled, exit code 0)
- **Limitations**:
  - Physical Apple iPad Safari hardware testing and live authenticated multi-role E2E screenshots were not executed in this offline/sandboxed verification pass (no Playwright binary installed; Neon DB is unreachable from the network-isolated sandbox).
  - Changes are local only (not pushed to GitHub, not deployed to Vercel, and APK not rebuilt).
