import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

test("AppShell renders unified APK header and bottom dock without desktop/tablet shell swap", () => {
  const src = read("src/components/shell/AppShell.tsx");
  assert.ok(src.includes("<MobileHeader"), "AppShell must render MobileHeader");
  assert.ok(src.includes("<MobileBottomNavigation"), "AppShell must render MobileBottomNavigation");
  assert.ok(src.includes("<NavigationDrawer"), "AppShell must render NavigationDrawer");
  assert.ok(!src.includes("<DesktopSidebar"), "AppShell must not replace APK shell with DesktopSidebar");
  assert.ok(!src.includes("<TabletNavigation"), "AppShell must not replace APK shell with TabletNavigation");
});

test("MobileHeader and MobileBottomNavigation are never hidden at md/lg/xl breakpoints", () => {
  const header = read("src/components/shell/MobileHeader.tsx");
  const bottomNav = read("src/components/shell/MobileBottomNavigation.tsx");
  assert.ok(!header.includes("md:hidden") && !header.includes("lg:hidden"), "MobileHeader must remain visible on iPad and desktop");
  assert.ok(!bottomNav.includes("md:hidden") && !bottomNav.includes("lg:hidden"), "MobileBottomNavigation must remain visible on iPad and desktop");
});

test("DashboardOverview banner and 3-metric count strip are visible on all viewports", () => {
  const overview = read("src/components/ui/dashboard-overview.tsx");
  assert.ok(!overview.includes("md:contents"), "DashboardOverview must not unwrap at md:");
  assert.ok(!overview.includes("md:hidden"), "DashboardOverview SVG and count strip must not hide on iPad/desktop");
});

test("NotificationCenter uses unified AppBottomSheet across all viewports", () => {
  const notif = read("src/components/shell/NotificationCenter.tsx");
  assert.ok(notif.includes("<AppBottomSheet"), "NotificationCenter must use AppBottomSheet");
  assert.ok(!notif.includes("md:hidden") && !notif.includes("hidden md:block"), "NotificationCenter must not split into different mobile/desktop UIs");
});

test("DocumentMediaGallery Camera button is not hidden on iPad/tablet/desktop", () => {
  const gallery = read("src/components/documents/DocumentMediaGallery.tsx");
  const cameraBtnMatch = gallery.match(/<button[\s\S]*?Camera[\s\S]*?<\/button>/);
  assert.ok(cameraBtnMatch, "Camera button must exist in DocumentMediaGallery");
  assert.ok(!cameraBtnMatch[0].includes("sm:hidden") && !cameraBtnMatch[0].includes("md:hidden"), "Camera button must remain visible on iPad and web");
});

test("AnalyticsHeader period/timestamp and CalendarDayCell typography preserve cross-device parity", () => {
  const header = read("src/components/analytics/AnalyticsHeader.tsx");
  assert.ok(!header.includes("hidden sm:flex"), "AnalyticsHeader period/timestamp must not be hidden on mobile/APK");
  const cell = read("src/components/calendar/CalendarDayCell.tsx");
  assert.ok(cell.includes("max-md:text-[14px] max-md:font-extrabold max-md:leading-[15px] max-md:tracking-tight"), "CalendarDayCell must preserve exact mobile village typography");
});

test("mobile.css core APK shell and dashboard rules are not gated to width < 48rem", () => {
  const css = read("src/app/mobile.css");
  const firstMediaIdx = css.indexOf("@media screen and (width < 48rem)");
  const tabbarIdx = css.indexOf(".mobile-tabbar {");
  const bannerIdx = css.indexOf(".dashboard-banner {");
  const countsIdx = css.indexOf(".dashboard-counts {");
  assert.ok(tabbarIdx !== -1 && (firstMediaIdx === -1 || tabbarIdx < firstMediaIdx), ".mobile-tabbar must apply outside < 48rem media query");
  assert.ok(bannerIdx !== -1 && (firstMediaIdx === -1 || bannerIdx < firstMediaIdx), ".dashboard-banner must apply outside < 48rem media query");
  assert.ok(countsIdx !== -1 && (firstMediaIdx === -1 || countsIdx < firstMediaIdx), ".dashboard-counts must apply outside < 48rem media query");
});

test("pwa-provider detects iPadOS Safari desktop-mode UA via maxTouchPoints", () => {
  const pwa = read("src/components/pwa-provider.tsx");
  assert.ok(pwa.includes("maxTouchPoints > 1"), "PWA provider must detect iPadOS Safari desktop-mode");
});

console.log("\n✅ All 8 universal APK parity tests passed.");
