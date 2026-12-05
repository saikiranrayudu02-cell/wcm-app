import {
  LayoutDashboard,
  Users,
  FileSpreadsheet,
  ClipboardList,
  FileCheck,
  Calendar,
  CalendarCheck,
  BarChart3,
  Mail,
  ShieldCheck,
  PhoneCall,
  User as UserIcon,
  History,
  Layers,
  Inbox,
  Menu,
  type LucideIcon,
} from "lucide-react";

export interface NavSubItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

export interface NavLinkItem {
  name: string;
  href: string;
  icon: LucideIcon;
  sectionHeader?: string;
  badge?: string;
  subItems?: NavSubItem[];
}

export interface BottomTabItem {
  name: string;
  href?: string;
  isMore?: boolean;
  icon: LucideIcon;
  badge?: string;
}

export function getSidebarLinks(role: string): NavLinkItem[] {
  if (role === "ADMIN") {
    return [
      { name: "Calendar", href: "/admin/calendar", icon: Calendar, sectionHeader: "Schedule & Bookings", badge: "Live" },
      { name: "Previous Meeting Preview", href: "/admin/previous-meetings", icon: History, sectionHeader: "History & Tracking", badge: "New" },
      { name: "Meeting Management", href: "/admin/meetings", icon: Layers, sectionHeader: "Administration", badge: "New" },
      { name: "User Management", href: "/admin/dashboard?tab=users", icon: Users },
      { name: "Submitted Reports", href: "/admin/dashboard?tab=reports", icon: FileSpreadsheet },
      { name: "Monthly Summary", href: "/admin/dashboard?tab=analytics", icon: BarChart3 },
      { name: "Send Messages", href: "/admin/dashboard?tab=messages", icon: Mail },
      { name: "Confirmations", href: "/admin/dashboard?tab=confirmations", icon: CalendarCheck },
      { name: "Completed Verifications", href: "/admin/completed-verifications", icon: ShieldCheck, sectionHeader: "Outreach & AI" },
      { name: "AI Calling Center", href: "/admin/calling-center", icon: PhoneCall, badge: "Voice AI" },
      { name: "Find People", href: "/find-people", icon: Users, sectionHeader: "Tools" },
      { name: "My Profile", href: "/profile", icon: UserIcon },
    ];
  }
  if (role === "STATE_LEADER") {
    return [
      { name: "Dashboard", href: "/state-leader/dashboard", icon: LayoutDashboard },
      { name: "Assigned Meetings", href: "/state-leader/assigned-meetings", icon: CalendarCheck, badge: "New" },
      { name: "Find People", href: "/find-people", icon: Users },
      { name: "My Profile", href: "/profile", icon: UserIcon },
    ];
  }
  if (role === "ZONE_LEADER") {
    return [
      { name: "Dashboard", href: "/zone-leader/dashboard", icon: LayoutDashboard },
      { name: "Assigned Meetings", href: "/zone-leader/assigned-meetings", icon: CalendarCheck, badge: "New" },
      { name: "Find People", href: "/find-people", icon: Users },
      { name: "My Profile", href: "/profile", icon: UserIcon },
    ];
  }
  if (role === "COORDINATOR" || role === "LEADER") {
    return [
      { name: "Dashboard", href: "/coordinator/dashboard", icon: LayoutDashboard },
      { name: "Received Meetings", href: "/coordinator/received-meetings", icon: Inbox, badge: "New" },
      { name: "Verification", href: "/coordinator/verification", icon: FileCheck },
      {
        name: "After Meeting",
        href: "/coordinator/attendance",
        icon: ClipboardList,
        subItems: [
          { name: "Attendance Form", href: "/coordinator/attendance", icon: FileSpreadsheet },
          { name: "After-Meeting Evaluation Form", href: "/coordinator/after-meeting", icon: ClipboardList },
        ],
      },
      { name: "Confirmations", href: "/coordinator/confirmations", icon: CalendarCheck },
      { name: "My Profile", href: "/profile", icon: UserIcon },
    ];
  }
  return [];
}

export function getBottomNavTabs(role: string): BottomTabItem[] {
  if (role === "ADMIN") {
    return [
      { name: "Schedule", href: "/admin/calendar", icon: Calendar },
      { name: "Meetings", href: "/admin/meetings", icon: Layers },
      { name: "Reports", href: "/admin/dashboard?tab=reports", icon: FileSpreadsheet },
      { name: "AI Calls", href: "/admin/calling-center", icon: PhoneCall, badge: "AI" },
      { name: "More", isMore: true, icon: Menu },
    ];
  }
  if (role === "COORDINATOR" || role === "LEADER") {
    return [
      { name: "Home", href: "/coordinator/dashboard", icon: LayoutDashboard },
      { name: "Meetings", href: "/coordinator/received-meetings", icon: Inbox },
      { name: "Verify", href: "/coordinator/verification", icon: FileCheck },
      { name: "Attendance", href: "/coordinator/attendance", icon: FileSpreadsheet },
      { name: "More", isMore: true, icon: Menu },
    ];
  }
  if (role === "STATE_LEADER") {
    return [
      { name: "Home", href: "/state-leader/dashboard", icon: LayoutDashboard },
      { name: "Meetings", href: "/state-leader/assigned-meetings", icon: CalendarCheck },
      { name: "People", href: "/find-people", icon: Users },
      { name: "Profile", href: "/profile", icon: UserIcon },
      { name: "More", isMore: true, icon: Menu },
    ];
  }
  return [
    { name: "Home", href: "/zone-leader/dashboard", icon: LayoutDashboard },
    { name: "Meetings", href: "/zone-leader/assigned-meetings", icon: CalendarCheck },
    { name: "People", href: "/find-people", icon: Users },
    { name: "Profile", href: "/profile", icon: UserIcon },
    { name: "More", isMore: true, icon: Menu },
  ];
}

export function getPageTitle(pathname: string, searchParams: URLSearchParams | null): string {
  if (pathname === "/admin/calendar") return "Outreach Schedule";
  if (pathname === "/admin/calling-center") return "AI Calling Center";
  if (pathname === "/admin/meetings") return "Meeting Management";
  if (pathname === "/admin/previous-meetings") return "Previous Meetings";
  if (pathname === "/admin/completed-verifications") return "Completed Verifications";
  if (pathname === "/admin/dashboard") {
    const tab = searchParams?.get("tab");
    if (tab === "reports") return "Submitted Reports";
    if (tab === "analytics") return "Monthly Summary";
    if (tab === "messages") return "Send Messages";
    if (tab === "confirmations") return "Confirmations";
    return "People Directory";
  }
  if (pathname === "/coordinator/dashboard") return "Field Operations";
  if (pathname === "/coordinator/verification") return "Verification Form";
  if (pathname === "/coordinator/attendance") return "Attendance Sheet";
  if (pathname === "/coordinator/after-meeting") return "Evaluation Form";
  if (pathname === "/coordinator/received-meetings") return "Assigned Meetings";
  if (pathname === "/coordinator/confirmations") return "Meeting Confirmations";
  if (pathname?.startsWith("/coordinator/report/")) return "Meeting Report";
  if (pathname === "/state-leader/dashboard") return "State Dashboard";
  if (pathname === "/state-leader/assigned-meetings") return "Assigned Meetings";
  if (pathname === "/zone-leader/dashboard") return "Zonal Dashboard";
  if (pathname === "/zone-leader/assigned-meetings") return "Assigned Meetings";
  if (pathname === "/find-people") return "Find People";
  if (pathname === "/profile") return "My Profile";
  return "WCM Outreach";
}

export function isRootHomePath(pathname: string): boolean {
  return (
    pathname === "/admin/dashboard" ||
    pathname === "/admin/calendar" ||
    pathname === "/coordinator/dashboard" ||
    pathname === "/state-leader/dashboard" ||
    pathname === "/zone-leader/dashboard"
  );
}

export function isLinkActive(
  linkHref: string | undefined,
  pathname: string,
  searchParams: URLSearchParams | null
): boolean {
  if (!linkHref) return false;
  const [linkPath, linkQuery] = linkHref.split("?");
  if (linkQuery) {
    if (pathname !== linkPath) return false;
    const currentTab = searchParams ? searchParams.get("tab") : null;
    const linkTab = new URLSearchParams(linkQuery).get("tab");
    if (!currentTab && linkTab === "users") return true;
    return currentTab === linkTab;
  }
  return pathname === linkPath;
}
