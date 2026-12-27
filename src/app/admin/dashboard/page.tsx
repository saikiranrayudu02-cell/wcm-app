"use client";

import { loadReportPages } from "@/lib/report-pages";
import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard-layout";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { 
  Users, FileSpreadsheet, Eye, UserPlus, Pencil, Trash2, 
  X, Save, FileText, ClipboardList, RefreshCw,
  Mail, Send, MessageSquare, CalendarCheck, Phone, BarChart3,
  ShieldCheck, PhoneCall, KeyRound, Power, CheckCircle2, XCircle, Search, Layers, GitFork, SlidersHorizontal, MoreVertical, MapPin, Droplet, Home
} from "lucide-react";
import { toast } from "sonner";
import { DashboardOverview } from "@/components/ui/dashboard-overview";
import { AppPageHeader, AppBottomSheet, AppSegmentedTabs } from "@/components/ui/app-primitives";

import { useUIStore } from "@/store/ui-store";
import { translate, formatRoleBadge } from "@/lib/translations";
import { FormStatusBadge } from "@/components/form-status-badge";
import { MeetingReviewModal } from "@/components/meeting-review-modal";
import { MonthlySummary } from "@/components/monthly-summary";
import { GeographicFilterBar, GeographicFilterState } from "@/components/geographic-filter-bar";
import { StateWorkloadOverview } from "@/components/state-workload-overview";
import { Lock } from "lucide-react";
import { CreateUserModal } from "@/components/create-user-modal";
import { EditUserModal } from "@/components/edit-user-modal";
import { ResetPasswordModal } from "@/components/reset-password-modal";
import { AdminHierarchyTree } from "@/components/admin-hierarchy-tree";
import { RoleBadge } from "@/components/role-badge";

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen w-full items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      </div>
    }>
      <AdminDashboardContent />
    </Suspense>
  );
}

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, language } = useUIStore();
  
  const urlTab = searchParams.get("tab") as "users" | "reports" | "analytics" | "messages" | "confirmations" | null;
  const [activeTab, setActiveTab] = useState<"users" | "reports" | "analytics" | "messages" | "confirmations">(
    urlTab && ["users", "reports", "analytics", "messages", "confirmations"].includes(urlTab) ? urlTab : "users"
  );

  useEffect(() => {
    if (urlTab && ["users", "reports", "analytics", "messages", "confirmations"].includes(urlTab)) {
      setActiveTab(urlTab);
    } else if (!urlTab) {
      setActiveTab("users");
    }
  }, [urlTab]);

  const handleTabChange = (tab: "users" | "reports" | "analytics" | "messages" | "confirmations") => {
    setActiveTab(tab);
    router.push(`/admin/dashboard?tab=${tab}`, { scroll: false });
  };
  
  // Users state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  
  // Reports state
  const [reportsList, setReportsList] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [geoFilters, setGeoFilters] = useState<GeographicFilterState>({});

  // Notifications (Messages) state
  const [notificationsList, setNotificationsList] = useState<any[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [msgRecipientId, setMsgRecipientId] = useState("");
  const [msgTitle, setMsgTitle] = useState("Admin Announcement");
  const [msgMessage, setMsgMessage] = useState("");
  const [msgSubmitting, setMsgSubmitting] = useState(false);

  // Confirmations state
  const [confirmationsList, setConfirmationsList] = useState<any[]>([]);
  const [confirmationsLoading, setConfirmationsLoading] = useState(true);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedConfirm, setSelectedConfirm] = useState<any | null>(null);
  const [adminFeedback, setAdminFeedback] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // User Management state
  const [userViewMode, setUserViewMode] = useState<"directory" | "tree">("directory");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");
  const [userStateFilter, setUserStateFilter] = useState("ALL");
  const [userZoneFilter, setUserZoneFilter] = useState("ALL");
  const [userDistrictFilter, setUserDistrictFilter] = useState("ALL");
  const [showUserFiltersSheet, setShowUserFiltersSheet] = useState(false);
  const [availableStates, setAvailableStates] = useState<any[]>([]);
  const [availableZones, setAvailableZones] = useState<any[]>([]);
  const [availableDistricts, setAvailableDistricts] = useState<any[]>([]);

  // User form modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [profileUser, setProfileUser] = useState<any | null>(null);
  const [actionMenuUser, setActionMenuUser] = useState<any | null>(null);

  const getInitials = (name?: string | null, username?: string | null) => {
    const src = (name || username || "U").trim();
    const parts = src.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  };

  const formatGeoSummary = (u: any) => {
    if (u.role === "ADMIN") return "National HQ";
    return [u.displayState || u.state, u.displayZone || u.zone, u.displayDistrict || u.district]
      .filter(Boolean)
      .join(" • ") || "Unassigned";
  };

  // Password reset modal state
  const [showResetModal, setShowResetModal] = useState(false);
  const [selectedUserForReset, setSelectedUserForReset] = useState<any | null>(null);

  // Report details modal state
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [reportDetail, setReportDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  
  const [submitting, setSubmitting] = useState(false);

  const usersRequest = React.useRef(0);
  const fetchUsers = async () => {
    const seq = ++usersRequest.current;
    try {
      setUsersLoading(true);
      const params = new URLSearchParams();
      if (userSearch) params.set("search", userSearch);
      if (userRoleFilter && userRoleFilter !== "ALL") params.set("role", userRoleFilter);
      if (userStatusFilter && userStatusFilter !== "ALL") params.set("status", userStatusFilter);
      if (userStateFilter && userStateFilter !== "ALL") params.set("state", userStateFilter);
      if (userZoneFilter && userZoneFilter !== "ALL") params.set("zone", userZoneFilter);
      if (userDistrictFilter && userDistrictFilter !== "ALL") params.set("district", userDistrictFilter);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (seq !== usersRequest.current) return;
      setUsersList(data);
    } catch (err) {
      if (seq !== usersRequest.current) return;
      toast.error("Failed to load users list");
    } finally {
      if (seq === usersRequest.current) setUsersLoading(false);
    }
  };

  const fetchGeographicFilters = async () => {
    try {
      const res = await fetch("/api/admin/hierarchy/states");
      if (res.ok) {
        const data = await res.json();
        setAvailableStates(data);
      }
    } catch {
      console.error("Failed to load filter states");
    }
  };

  useEffect(() => {
    fetchGeographicFilters();
  }, []);

  useEffect(() => {
    if (!userStateFilter || userStateFilter === "ALL") {
      setAvailableZones([]);
      setUserZoneFilter("ALL");
      setAvailableDistricts([]);
      setUserDistrictFilter("ALL");
      return;
    }
    const fetchZonesForFilter = async () => {
      try {
        const res = await fetch(`/api/admin/hierarchy/zones?stateName=${encodeURIComponent(userStateFilter)}`);
        if (res.ok) {
          const data = await res.json();
          setAvailableZones(data);
        }
      } catch {
        console.error("Failed to load filter zones");
      }
    };
    fetchZonesForFilter();
  }, [userStateFilter]);

  useEffect(() => {
    const fetchDistrictsForFilter = async () => {
      try {
        const params = new URLSearchParams();
        if (userStateFilter && userStateFilter !== "ALL") params.set("stateName", userStateFilter);
        if (userZoneFilter && userZoneFilter !== "ALL") params.set("zoneName", userZoneFilter);
        const res = await fetch(`/api/admin/hierarchy/districts?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setAvailableDistricts(data);
        }
      } catch {
        console.error("Failed to load filter districts");
      }
    };
    fetchDistrictsForFilter();
  }, [userStateFilter, userZoneFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 200);
    return () => clearTimeout(timer);
  }, [userSearch, userRoleFilter, userStatusFilter, userStateFilter, userZoneFilter, userDistrictFilter]);

  const handleToggleUserStatus = async (u: any) => {
    const nextStatus = !u.isActive;
    const confirmMsg = nextStatus
      ? `Are you sure you want to reactivate ${u.username}?`
      : `Are you sure you want to deactivate ${u.username}? They will no longer be able to log in or take actions.`;
    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/admin/users/${u.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update status");
        return;
      }
      toast.success(data.message || "User status updated");
      fetchUsers();
    } catch {
      toast.error("An error occurred");
    }
  };

  const handleOpenResetPassword = (u: any) => {
    setSelectedUserForReset(u);
    setShowResetModal(true);
  };

  const handleEditUserClick = (u: any) => {
    setSelectedUser(u);
    setShowEditModal(true);
  };

  const reportsRequest = React.useRef(0);
  const fetchReports = async (filters: GeographicFilterState = geoFilters) => {
    const seq = ++reportsRequest.current;
    try {
      setReportsLoading(true);
      const params = new URLSearchParams();
      if (filters.state) params.set("state", filters.state);
      if (filters.zone) params.set("zone", filters.zone);
      if (filters.district) params.set("district", filters.district);
      if (filters.part) params.set("part", filters.part);

      const data = await loadReportPages(params);
      if (seq !== reportsRequest.current) return;
      setReportsList(data);
    } catch (err) {
      if (seq !== reportsRequest.current) return;
      toast.error("Failed to load reports list");
    } finally {
      if (seq === reportsRequest.current) setReportsLoading(false);
    }
  };

  const handleGeoFilterChange = (newFilters: GeographicFilterState) => {
    setGeoFilters(newFilters);
    fetchReports(newFilters);
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setNotificationsList(data);
    } catch (err) {
      toast.error("Failed to load sent messages");
    } finally {
      setNotificationsLoading(false);
    }
  };

  const fetchConfirmations = async () => {
    try {
      const res = await fetch("/api/confirmations");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setConfirmationsList(data);
    } catch (err) {
      toast.error("Failed to load meeting confirmations list");
    } finally {
      setConfirmationsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
    fetchNotifications();
    fetchConfirmations();
  }, []);

  const requestedReport = searchParams.get("reportId");
  useEffect(() => {
    if (requestedReport) void handleOpenReport(encodeURIComponent(requestedReport));
  }, [requestedReport]);

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgRecipientId) {
      toast.error("Please select a recipient Coordinator");
      return;
    }
    if (!msgMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }
    setMsgSubmitting(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: msgRecipientId,
          title: msgTitle,
          message: msgMessage,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Failed to send message");
      } else {
        toast.success("Message sent successfully");
        setMsgMessage("");
        setMsgTitle("Admin Announcement");
        setMsgRecipientId("");
        fetchNotifications();
      }
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setMsgSubmitting(false);
    }
  };

  const handleReviewConfirmation = async (status: "APPROVED" | "REJECTED") => {
    if (!selectedConfirm) return;
    setReviewSubmitting(true);
    try {
      const res = await fetch(`/api/confirmations/${selectedConfirm.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminFeedback: adminFeedback || undefined,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Failed to update request");
      } else {
        toast.success(`Request ${status === "APPROVED" ? "approved" : "rejected"} successfully!`);
        setShowConfirmModal(false);
        setAdminFeedback("");
        setSelectedConfirm(null);
        fetchConfirmations();
      }
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const openreportRequest = React.useRef(0);
  const closeReport = () => {
    ++openreportRequest.current;
    setSelectedReportId(null);
    setReportDetail(null);
    setDetailLoading(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has("reportId")) {
      url.searchParams.delete("reportId");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  };
  const handleOpenReport = async (id: string) => {
    const seq = ++openreportRequest.current;
    setSelectedReportId(id);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/reports/${id}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (seq !== openreportRequest.current) return;
      setReportDetail(data);
    } catch (err) {
      if (seq !== openreportRequest.current) return;
      toast.error("Failed to load report details");
      closeReport();
    } finally {
      if (seq === openreportRequest.current) setDetailLoading(false);
    }
  };

  const handleReviewReport = async (action: "APPROVE" | "REQUEST_CHANGES" | "REJECT") => {
    if (!reportDetail) return;
    const reviewSeq = openreportRequest.current;
    if (["REQUEST_CHANGES", "REJECT"].includes(action) && !reviewFeedback.trim()) {
      toast.error("Comments are required to reject or request changes.");
      return;
    }
    setReviewSubmitting(true);
    try {
      const res = await fetch(`/api/reports/${selectedReportId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comment: reviewFeedback }),
      });
      if (res.ok) {
        toast.success(`Report ${action === "APPROVE" ? "Approved & Finalized" : action === "REJECT" ? "Rejected" : "Returned for changes"}`);
        setReviewFeedback("");
        if (reviewSeq === openreportRequest.current) closeReport();
        fetchReports();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to review report");
      }
    } catch (err) {
      toast.error("An unexpected error occurred");
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <PullToRefresh onRefresh={async () => { await Promise.all([fetchUsers(), fetchReports(), fetchNotifications(), fetchConfirmations()]); }}>
      <div className="role-dashboard space-y-3 text-left">
        {/* Compact Operational Header */}
        <DashboardOverview counts={[usersLoading ? null : usersList.length, reportsLoading ? null : reportsList.length, notificationsLoading ? null : notificationsList.length]}>
          <AppPageHeader
            title={activeTab === "users" ? "People" : "Admin Operations"}
            subtitle={
              activeTab === "users"
                ? `${usersList.length} accounts in directory`
                : "Reports, analytics, messages & confirmations"
            }
            actions={
              <>
                <button
                  onClick={() => {
                    fetchUsers();
                    fetchReports();
                    fetchNotifications();
                    fetchConfirmations();
                    toast.success("Refreshed");
                  }}
                  aria-label="Refresh"
                  className="h-9 w-9 rounded-xl border border-border bg-card hover:bg-accent text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                {activeTab === "users" && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover px-3.5 h-9 text-xs font-semibold text-white transition-colors shadow-xs cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Create User</span>
                  </button>
                )}
              </>
            }
          />
        </DashboardOverview>

        {/* Clean Non-Clipping Segmented Tabs */}
        <AppSegmentedTabs
          value={activeTab as "users" | "reports" | "analytics" | "messages" | "confirmations"}
          onChange={(t) => handleTabChange(t)}
          tabs={[
            { id: "users", label: "People", count: usersList.length, icon: <Users className="h-3.5 w-3.5" /> },
            { id: "reports", label: "Reports", count: reportsList.length, icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
            { id: "analytics", label: "Summary", icon: <BarChart3 className="h-3.5 w-3.5" /> },
            { id: "messages", label: "Messages", icon: <Mail className="h-3.5 w-3.5" /> },
            { id: "confirmations", label: "Confirmations", icon: <CalendarCheck className="h-3.5 w-3.5" /> },
          ]}
        />

        {/* Tab Contents: Users */}
        {activeTab === "users" && (
          <div className="space-y-3 text-left">
            {/* Compact Real Hierarchy Stats & View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="directory-stats flex items-center gap-3 text-xs text-muted-foreground">
                <span>
                  Active: <strong className="text-foreground">{usersList.filter((u) => u.isActive !== false).length}</strong>
                </span>
                <span>•</span>
                <span>
                  Leaders: <strong className="text-foreground">{usersList.filter((u) => u.role === "STATE_LEADER" || u.role === "ZONE_LEADER").length}</strong>
                </span>
                <span>•</span>
                <span>
                  Coordinators: <strong className="text-foreground">{usersList.filter((u) => u.role === "COORDINATOR").length}</strong>
                </span>
              </div>

              <AppSegmentedTabs
                value={userViewMode}
                onChange={(v) => setUserViewMode(v)}
                tabs={[
                  { id: "directory", label: "Directory", icon: <Users className="h-3.5 w-3.5" /> },
                  { id: "tree", label: "Hierarchy", icon: <GitFork className="h-3.5 w-3.5" /> },
                ]}
              />
            </div>

            {/* Tree View */}
            {userViewMode === "tree" ? (
              <AdminHierarchyTree
                onEditUser={handleEditUserClick}
                onResetPassword={handleOpenResetPassword}
                onToggleStatus={handleToggleUserStatus}
              />
            ) : (
              /* Directory View */
              <div className="space-y-3">
                {/* Search Bar + Single Filter Sheet Trigger */}
                <div className="directory-search flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search name, username, phone..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full h-11 rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowUserFiltersSheet(true)}
                    className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-xl border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-primary" />
                    <span>Filter</span>
                    {[userRoleFilter, userStatusFilter, userStateFilter, userZoneFilter, userDistrictFilter].filter((f) => f && f !== "ALL").length > 0 && (
                      <span className="h-5 min-w-5 px-1 rounded-full bg-primary text-white text-[10px] font-semibold flex items-center justify-center">
                        {[userRoleFilter, userStatusFilter, userStateFilter, userZoneFilter, userDistrictFilter].filter((f) => f && f !== "ALL").length}
                      </span>
                    )}
                  </button>
                </div>

                {/* Filter Bottom Sheet */}
                <AppBottomSheet
                  open={showUserFiltersSheet}
                  onClose={() => setShowUserFiltersSheet(false)}
                  title="Filter People"
                  subtitle="Narrow directory by role, account status, and hierarchy"
                  footer={
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setUserRoleFilter("ALL");
                          setUserStatusFilter("ALL");
                          setUserStateFilter("ALL");
                          setUserZoneFilter("ALL");
                          setUserDistrictFilter("ALL");
                        }}
                        className="flex-1 h-11 rounded-xl border border-border bg-background text-xs font-semibold text-foreground hover:bg-accent cursor-pointer"
                      >
                        Reset All
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowUserFiltersSheet(false)}
                        className="flex-1 h-11 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover cursor-pointer"
                      >
                        Show Results ({usersList.length})
                      </button>
                    </div>
                  }
                >
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">Role</label>
                      <select
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value)}
                        className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                      >
                        <option value="ALL">All Roles</option>
                        <option value="STATE_LEADER">State Leader</option>
                        <option value="ZONE_LEADER">Zonal Leader</option>
                        <option value="COORDINATOR">Coordinator</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">Account Status</label>
                      <select
                        value={userStatusFilter}
                        onChange={(e) => setUserStatusFilter(e.target.value)}
                        className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">Active Accounts</option>
                        <option value="INACTIVE">Deactivated Accounts</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">State</label>
                      <select
                        value={userStateFilter}
                        onChange={(e) => {
                          setUserStateFilter(e.target.value);
                          setUserZoneFilter("ALL");
                          setUserDistrictFilter("ALL");
                        }}
                        className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                      >
                        <option value="ALL">All States</option>
                        {availableStates.map((s) => (
                          <option key={s.id} value={s.name}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">Zone</label>
                      <select
                        value={userZoneFilter}
                        onChange={(e) => {
                          setUserZoneFilter(e.target.value);
                          setUserDistrictFilter("ALL");
                        }}
                        disabled={!userStateFilter || userStateFilter === "ALL" || availableZones.length === 0}
                        className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground disabled:opacity-50"
                      >
                        <option value="ALL">All Zones</option>
                        {availableZones.map((z) => (
                          <option key={z.id} value={z.name}>{z.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1">District</label>
                      <select
                        value={userDistrictFilter}
                        onChange={(e) => setUserDistrictFilter(e.target.value)}
                        disabled={availableDistricts.length === 0}
                        className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground disabled:opacity-50"
                      >
                        <option value="ALL">All Districts</option>
                        {availableDistricts.map((d) => (
                          <option key={d.id} value={d.name}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </AppBottomSheet>

                {/* Directory Table */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden text-left">
                  {usersLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
                      <span className="text-xs font-bold uppercase tracking-wider">Loading users...</span>
                    </div>
                  ) : usersList.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider italic">No Users Found Matching Filters</div>
                  ) : (
                    <>
                      {/* Mobile Compact Directory Rows (< md) */}
                      <div className="contact-rows md:hidden divide-y divide-border/60">
                        {usersList.map((u) => (
                          <div
                            key={u.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setProfileUser(u)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setProfileUser(u);
                              }
                            }}
                            className={`px-3.5 py-3 flex items-center gap-3 transition-colors cursor-pointer active:bg-accent/60 hover:bg-accent/30 ${
                              !u.isActive ? "bg-red-50/30 dark:bg-red-950/10" : ""
                            }`}
                          >
                            {/* Avatar / Photo + Status Dot */}
                            <div className="relative shrink-0">
                              {u.image ? (
                                <img
                                  src={u.image}
                                  alt={u.name || u.username}
                                  className="h-10 w-10 rounded-full object-cover border border-border"
                                />
                              ) : (
                                <div className="h-10 w-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-xs font-bold">
                                  {getInitials(u.name, u.username)}
                                </div>
                              )}
                              <span
                                title={u.isActive ? "Active" : "Deactivated"}
                                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${
                                  u.isActive ? "bg-emerald-500" : "bg-red-500"
                                }`}
                              />
                            </div>

                            {/* Name, Role, Geography, Status */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {u.name || u.username}
                                </span>
                                <RoleBadge role={u.role} size="xs" />
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate mt-0.5">
                                <span className="truncate">{formatGeoSummary(u)}</span>
                                <span>•</span>
                                <span className={u.isActive ? "text-emerald-600 dark:text-emerald-400 font-medium shrink-0" : "text-red-500 font-medium shrink-0"}>
                                  {u.isActive ? "Active" : "Inactive"}
                                </span>
                              </div>
                            </div>

                            {/* 3-Dot Contextual Menu */}
                            <button
                              type="button"
                              aria-label={`Actions for ${u.name || u.username}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActionMenuUser(u);
                              }}
                              className="h-9 w-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 cursor-pointer"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Desktop / Tablet Table View (>= md) */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-slate-100 dark:bg-[#202024] border-b border-slate-200 dark:border-[#38383e] text-slate-900 dark:text-white font-semibold text-xs">
                              <th className="px-5 py-3.5 text-slate-900 dark:text-white">Person</th>
                              <th className="px-5 py-3.5 text-slate-900 dark:text-white">Role</th>
                              <th className="px-5 py-3.5 text-slate-900 dark:text-white">Hierarchy Assignment</th>
                              <th className="px-5 py-3.5 text-slate-900 dark:text-white">Parent Zonal Leader</th>
                              <th className="px-5 py-3.5 text-center text-slate-900 dark:text-white">Status</th>
                              <th className="px-5 py-3.5 text-right text-slate-900 dark:text-white">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-100">
                            {usersList.map((u) => (
                              <tr
                                key={u.id}
                                onClick={() => setProfileUser(u)}
                                className={`transition-colors cursor-pointer ${
                                  u.isActive
                                    ? "hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                                    : "bg-red-50/20 dark:bg-red-950/10 hover:bg-red-50/40 opacity-80"
                                }`}
                              >
                                <td className="px-5 py-3.5">
                                  <div className="flex items-center gap-3">
                                    {u.image ? (
                                      <img
                                        src={u.image}
                                        alt={u.name || u.username}
                                        className="h-9 w-9 rounded-full object-cover border border-border shrink-0"
                                      />
                                    ) : (
                                      <div className="h-9 w-9 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-xs font-bold shrink-0">
                                        {getInitials(u.name, u.username)}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <span className="font-semibold text-slate-900 dark:text-white block truncate">{u.name || u.username}</span>
                                      <span className="text-[11px] text-slate-500 dark:text-slate-300 block font-medium">@{u.username}</span>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-5 py-3.5">
                                  <RoleBadge role={u.role} size="sm" />
                                </td>
                                <td className="px-5 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                                  {u.role === "ADMIN" ? (
                                    <span className="text-slate-400">National Headquarters</span>
                                  ) : (
                                    <div className="space-y-0.5">
                                      <span className="font-semibold block text-slate-800 dark:text-white">{u.displayState || u.state || "All States"}</span>
                                      {(u.displayZone || u.zone) && (
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Zone: {u.displayZone || u.zone}</span>
                                      )}
                                      {(u.displayDistrict || u.district) && (
                                        <span className="text-[10px] text-slate-400 block">District: {u.displayDistrict || u.district}</span>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-xs">
                                  {u.role === "COORDINATOR" ? (
                                    u.parentZonalLeader ? (
                                      <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300">
                                        <span className="font-semibold block text-[11px]">{u.parentZonalLeader.name}</span>
                                        <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400 block">@{u.parentZonalLeader.username}</span>
                                      </div>
                                    ) : (
                                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Unassigned</span>
                                    )
                                  ) : (
                                    <span className="text-slate-400 text-xs">—</span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-center">
                                  {u.isActive ? (
                                    <span className="inline-flex rounded-full bg-emerald-500/15 dark:bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                      Active
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded-full bg-red-500/15 dark:bg-red-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-300 border border-red-500/30">
                                      Deactivated
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-right">
                                  <button
                                    type="button"
                                    aria-label={`Actions for ${u.name || u.username}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionMenuUser(u);
                                    }}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                {/* Contextual Three-Dot Action Sheet */}
                <AppBottomSheet
                  open={!!actionMenuUser}
                  onClose={() => setActionMenuUser(null)}
                  title={actionMenuUser?.name || actionMenuUser?.username || "User Actions"}
                  subtitle={actionMenuUser ? `@${actionMenuUser.username} • ${formatGeoSummary(actionMenuUser)}` : undefined}
                >
                  {actionMenuUser && (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const target = actionMenuUser;
                          setActionMenuUser(null);
                          setProfileUser(target);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-foreground hover:bg-accent transition-colors cursor-pointer text-left"
                      >
                        <Eye className="h-4 w-4 text-primary" />
                        <span>View Complete Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = actionMenuUser;
                          setActionMenuUser(null);
                          handleEditUserClick(target);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-foreground hover:bg-accent transition-colors cursor-pointer text-left"
                      >
                        <Pencil className="h-4 w-4 text-slate-500" />
                        <span>Edit User Details</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = actionMenuUser;
                          setActionMenuUser(null);
                          handleOpenResetPassword(target);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer text-left"
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>Reset Password</span>
                      </button>
                      {actionMenuUser.role !== "ADMIN" && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = actionMenuUser;
                            setActionMenuUser(null);
                            handleToggleUserStatus(target);
                          }}
                          className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer text-left ${
                            actionMenuUser.isActive
                              ? "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                              : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          }`}
                        >
                          <Power className="h-4 w-4" />
                          <span>{actionMenuUser.isActive ? "Deactivate Account" : "Activate Account"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </AppBottomSheet>

                {/* Complete User Profile Sheet (Row Tap) */}
                <AppBottomSheet
                  open={!!profileUser}
                  onClose={() => setProfileUser(null)}
                  title={profileUser?.name || profileUser?.username || "User Profile"}
                  subtitle={profileUser ? `@${profileUser.username}` : undefined}
                  footer={
                    profileUser ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const target = profileUser;
                            setProfileUser(null);
                            handleEditUserClick(target);
                          }}
                          className="flex-1 h-11 rounded-xl border border-border bg-background hover:bg-accent text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const target = profileUser;
                            setProfileUser(null);
                            handleOpenResetPassword(target);
                          }}
                          className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>Password</span>
                        </button>
                        {profileUser.role !== "ADMIN" && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = profileUser;
                              setProfileUser(null);
                              handleToggleUserStatus(target);
                            }}
                            className={`h-11 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                              profileUser.isActive
                                ? "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100"
                                : "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100"
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>{profileUser.isActive ? "Deactivate" : "Activate"}</span>
                          </button>
                        )}
                      </div>
                    ) : undefined
                  }
                >
                  {profileUser && (
                    <div className="space-y-4">
                      {/* Identity Header */}
                      <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-muted/50 border border-border/60">
                        {profileUser.image ? (
                          <img
                            src={profileUser.image}
                            alt={profileUser.name || profileUser.username}
                            className="h-14 w-14 rounded-2xl object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center text-base font-bold shrink-0">
                            {getInitials(profileUser.name, profileUser.username)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-base font-semibold text-foreground truncate">
                            {profileUser.name || profileUser.username}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <RoleBadge role={profileUser.role} size="xs" />
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                profileUser.isActive
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-red-500/15 text-red-600 dark:text-red-400"
                              }`}
                            >
                              {profileUser.isActive ? "Active" : "Deactivated"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Details Grid */}
                      <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-background">
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5" />
                            Mobile
                          </span>
                          {profileUser.phoneNumber ? (
                            <a href={`tel:${profileUser.phoneNumber}`} className="font-semibold text-primary">
                              {profileUser.phoneNumber}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">Not provided</span>
                          )}
                        </div>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5" />
                            Email
                          </span>
                          <span className="font-medium text-foreground truncate">{profileUser.email || "Not provided"}</span>
                        </div>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            Assignment
                          </span>
                          <span className="font-medium text-foreground text-right">{formatGeoSummary(profileUser)}</span>
                        </div>
                        {profileUser.role === "COORDINATOR" && (
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground">Parent Zonal Leader</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {profileUser.parentZonalLeader
                                ? `${profileUser.parentZonalLeader.name} (@${profileUser.parentZonalLeader.username})`
                                : "Unassigned"}
                            </span>
                          </div>
                        )}
                        {profileUser.bloodGroup && (
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground flex items-center gap-1.5">
                              <Droplet className="h-3.5 w-3.5" />
                              Blood Group
                            </span>
                            <span className="font-semibold text-foreground">{profileUser.bloodGroup}</span>
                          </div>
                        )}
                        {profileUser.address && (
                          <div className="px-3.5 py-2.5 space-y-1 text-xs">
                            <span className="text-muted-foreground flex items-center gap-1.5">
                              <Home className="h-3.5 w-3.5" />
                              Residential Address
                            </span>
                            <p className="font-medium text-foreground">{profileUser.address}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </AppBottomSheet>
              </div>
            )}
          </div>
        )}

      {/* Tab Contents: Reports */}
      {activeTab === "reports" && (
        <div className="space-y-4 animate-fadeIn">
          {/* State-Wise Workload & Calling Analytics Header */}
          <StateWorkloadOverview
            onSelectGeographicScope={(st, zn, dt) => handleGeoFilterChange({ state: st, zone: zn, district: dt })}
          />

          {/* Hierarchical Geographic Dependent Filter Bar */}
          <GeographicFilterBar onFilterChange={handleGeoFilterChange} />

          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden text-left">
            {reportsLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
                <span className="text-xs font-bold uppercase tracking-wider">Loading reports for selected region...</span>
              </div>
            ) : reportsList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider italic">
                {geoFilters.state || geoFilters.zone || geoFilters.district
                  ? `No Forms Found for Selected Location (${[geoFilters.state, geoFilters.zone ? `${geoFilters.zone} Zone` : null, geoFilters.district, geoFilters.part].filter(Boolean).join(" • ")})`
                  : "No Reports Found"}
              </div>
            ) : (
            <>
              {/* Mobile Cards (Phone View: < md) */}
              <div className="report-cards md:hidden space-y-3 p-3">
                {reportsList.map((r) => (
                  <div
                    key={r.id}
                    className="adaptive-panel p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">
                          {r.meetingReferenceId || r.reportId}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          {r.verification?.churchMinistryName || r.title || r.convenerName || r.meetingReferenceId || r.reportId}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                            {r.state}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                            {r.district}
                          </span>
                          {r.isCallLocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 inline-flex items-center gap-1">
                              <Lock className="h-2.5 w-2.5" /> Answered
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 font-bold block mt-1">
                          Coordinator: {r.coordinatorName || r.leader?.username || "Leader"}
                        </span>
                      </div>
                    </div>

                    {/* 3 Form Status Badges */}
                    <div className="grid grid-cols-3 gap-1.5 py-2.5 border-y border-slate-200 dark:border-slate-800 text-center">
                      <div>
                        <span className="text-[9px] uppercase font-black text-slate-600 dark:text-slate-400 block mb-1">1. Verify</span>
                        <FormStatusBadge status={r.verificationStatus} size="sm" />
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-black text-slate-600 dark:text-slate-400 block mb-1">2. Attend</span>
                        <FormStatusBadge status={r.attendanceStatus} isLocked={r.isAttendanceLocked} size="sm" />
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-black text-slate-600 dark:text-slate-400 block mb-1">3. Eval</span>
                        <FormStatusBadge status={r.evaluationStatus} isLocked={r.isEvaluationLocked} size="sm" />
                      </div>
                    </div>

                    <div className="text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-bold">Dates:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{r.meetingDates || "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-bold">Location:</span>
                        <span className="font-bold text-slate-900 dark:text-white min-w-0 wrap-anywhere pl-2 text-right">{r.location || "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-bold">Area:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{r.areaLabel || r.zone || r.leader?.zone || "N/A"}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => { ++openreportRequest.current; setSelectedReportId(r.id); setDetailLoading(false); }}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-white px-4 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                        Open Forms & Review
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-[#202024] border-b border-slate-200 dark:border-[#38383e] text-slate-900 dark:text-white font-black uppercase tracking-wider text-[11px]">
                      <th className="px-5 py-4 text-slate-900 dark:text-white">Meeting Details</th>
                      <th className="px-5 py-4 text-slate-900 dark:text-white">Coordinator</th>
                      <th className="px-4 py-4 text-center text-slate-900 dark:text-white">1. Verification</th>
                      <th className="px-4 py-4 text-center text-slate-900 dark:text-white">2. Attendance</th>
                      <th className="px-4 py-4 text-center text-slate-900 dark:text-white">3. Evaluation</th>
                      <th className="px-5 py-4 text-right text-slate-900 dark:text-white">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-200">
                    {reportsList.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors">
                        <td className="px-5 py-4">
                          <div className="font-mono text-xs font-black text-blue-600 dark:text-blue-400">{r.meetingReferenceId || r.reportId}</div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white mt-0.5">{r.verification?.churchMinistryName || r.title || r.convenerName || r.meetingReferenceId || r.reportId}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold mt-0.5">{r.meetingDates || "N/A"} • {r.location || "N/A"}</div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-bold block text-xs text-slate-900 dark:text-white">{r.coordinatorName || r.leader?.name || r.leader?.username}</span>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                              {r.state}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                              {r.areaLabel || r.zone}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                              {r.district}
                            </span>
                            {r.isCallLocked && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 inline-flex items-center gap-1">
                                <Lock className="h-2.5 w-2.5" /> Answered & Locked
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <FormStatusBadge status={r.verificationStatus} size="sm" />
                        </td>
                        <td className="px-4 py-4 text-center">
                          <FormStatusBadge status={r.attendanceStatus} isLocked={r.isAttendanceLocked} size="sm" />
                        </td>
                        <td className="px-4 py-4 text-center">
                          <FormStatusBadge status={r.evaluationStatus} size="sm" isLocked={r.isEvaluationLocked} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => { ++openreportRequest.current; setSelectedReportId(r.id); setDetailLoading(false); }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer active:scale-[0.96]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Review Forms
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          </div>
        </div>
      )}

        {/* Tab Contents: Analytics / Monthly Summary */}
        {activeTab === "analytics" && (
          <div className="adaptive-panel bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm p-4 sm:p-6 animate-fadeIn text-left">
            <MonthlySummary role="ADMIN" user={user} language={language} />
          </div>
        )}

        {/* Tab Contents: Messages */}
        {activeTab === "messages" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn text-left">
            {/* Compose Card */}
            <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm p-6 space-y-4 h-fit">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2">
                <Send className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Compose Message
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed">
                Send a direct message to a specific coordinator. The message is only visible to the recipient in their notifications.
              </p>

              <form onSubmit={handleSendNotification} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-400 mb-1.5">
                    Select Recipient Coordinator *
                  </label>
                  <select
                    required
                    value={msgRecipientId}
                    onChange={(e) => setMsgRecipientId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-semibold"
                  >
                    <option value="">-- Choose Coordinator --</option>
                    {usersList
                      .filter((u) => u.role === "COORDINATOR" || u.role === "LEADER")
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.username} (State: {u.state || "All"})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-400 mb-1.5">
                    Subject / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={msgTitle}
                    onChange={(e) => setMsgTitle(e.target.value)}
                    placeholder="e.g. System Announcement"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-600 transition-all font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-400 mb-1.5">
                    Message Content *
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={msgMessage}
                    onChange={(e) => setMsgMessage(e.target.value)}
                    placeholder="Type your message details here..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-600 transition-all font-semibold"
                  />
                </div>

                <button
                  type="submit"
                  disabled={msgSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-blue-700 disabled:opacity-50 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                >
                  <Send className="h-4 w-4" />
                  {msgSubmitting ? "Sending..." : "Send Message"}
                </button>
              </form>
            </div>

            {/* Sent Messages History List */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2">
                  <MessageSquare className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
                  Sent Messages History
                </h3>
              </div>

              {notificationsLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
                  <span className="text-xs font-bold uppercase tracking-wider">Loading sent history...</span>
                </div>
              ) : notificationsList.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider italic">No Messages Sent Yet</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-[#202024] border-b border-slate-200 dark:border-[#38383e] text-slate-900 dark:text-white font-black uppercase tracking-wider text-[10px]">
                        <th className="px-6 py-4 text-slate-900 dark:text-white">Recipient</th>
                        <th className="px-6 py-4 text-slate-900 dark:text-white">Title & Message</th>
                        <th className="px-6 py-4 text-slate-900 dark:text-white">Date Sent</th>
                        <th className="px-6 py-4 text-center text-slate-900 dark:text-white">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                      {notificationsList.map((n) => (
                        <tr key={n.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/5 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-800 dark:text-white">
                            {n.recipient?.username}
                          </td>
                          <td className="px-6 py-4 max-w-xs sm:max-w-sm lg:max-w-md">
                            <span className="font-bold block text-slate-800 dark:text-white text-xs">{n.title}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 block truncate mt-0.5 font-medium">{n.message}</span>
                          </td>
                          <td className="px-6 py-4 text-xs font-mono font-bold text-slate-400">
                            {new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {n.read ? (
                              <span className="inline-flex rounded-full bg-emerald-50 dark:bg-emerald-950/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-400 border border-emerald-200/20">
                                Read
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                Unread
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab Contents: Confirmations */}
        {activeTab === "confirmations" && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden animate-fadeIn text-left">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 dark:text-white flex items-center gap-2">
                <CalendarCheck className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
                Coordinators' Proposals
              </h3>
            </div>

            {confirmationsLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
                <span className="text-xs font-bold uppercase tracking-wider">Loading proposals...</span>
              </div>
            ) : confirmationsList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider italic">No Proposals Found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-[#202024] border-b border-slate-200 dark:border-[#38383e] text-slate-900 dark:text-white font-black uppercase tracking-wider text-[10px]">
                      <th className="px-6 py-4 text-slate-900 dark:text-white">Coordinator</th>
                      <th className="px-6 py-4 text-slate-900 dark:text-white">Details</th>
                      <th className="px-6 py-4 text-slate-900 dark:text-white">Message</th>
                      <th className="px-6 py-4 text-slate-900 dark:text-white">Status</th>
                      <th className="px-6 py-4 text-right text-slate-900 dark:text-white">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {confirmationsList.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-800/5 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-800 dark:text-white">
                          {c.leader?.username}
                          <span className="text-[9px] text-slate-400 block font-semibold uppercase mt-0.5">State: {c.leader?.state || "N/A"} | Zone: {c.leader?.zone || "N/A"}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold block text-slate-800 dark:text-white text-xs">{c.location}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-semibold mt-0.5">Dates: {c.meetingDates}</span>
                          <span className="text-[10px] text-slate-400 block mt-0.5">Exp. Attendance: {c.expectedAttendance}</span>
                        </td>
                        <td className="px-6 py-4 max-w-xs whitespace-pre-wrap text-slate-600 dark:text-slate-300 text-xs font-semibold leading-relaxed">
                          {c.message}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                            c.status === "PENDING"
                              ? "bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-200/30"
                              : c.status === "APPROVED"
                              ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 border-emerald-200/30"
                              : "bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border-red-200/30"
                          }`}>
                            {c.status}
                          </span>
                          {c.adminFeedback && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 italic mt-1 max-w-xs truncate">
                              Feedback: "{c.adminFeedback}"
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {c.status === "PENDING" ? (
                            <button
                              onClick={() => {
                                setSelectedConfirm(c);
                                setAdminFeedback("");
                                setShowConfirmModal(true);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors cursor-pointer active:scale-[0.96]"
                            >
                              Review
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Reviewed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dynamic Role-Based Create User Modal */}
      <CreateUserModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onUserCreated={fetchUsers}
      />

      {/* Edit User Details & Territory Assignment Modal */}
      <EditUserModal
        isOpen={showEditModal}
        user={selectedUser}
        onClose={() => {
          setShowEditModal(false);
          setSelectedUser(null);
        }}
        onUserUpdated={fetchUsers}
      />

      {/* Secure Password Reset Modal */}
      <ResetPasswordModal
        isOpen={showResetModal}
        user={selectedUserForReset}
        onClose={() => {
          setShowResetModal(false);
          setSelectedUserForReset(null);
        }}
        onPasswordReset={fetchUsers}
      />

      {/* Meeting-wise 3-Forms Review Modal */}
      <MeetingReviewModal
        isOpen={!!selectedReportId}
        onClose={() => {
          closeReport();
          setReportDetail(null);
        }}
        reportId={selectedReportId}
        role="ADMIN"
        username="Admin"
        onUpdated={fetchReports}
      />

      {/* Modal: Review Confirmation Request */}
      {showConfirmModal && selectedConfirm && (
        <div className="form-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 sm:p-6 pb-[max(1.25rem,var(--sab))] sm:pb-6 border-t sm:border border-slate-200 dark:border-slate-800 text-left max-h-[92dvh] overflow-y-auto scroll-touch animate-sheetSlideUp sm:animate-modal sm:my-auto">
            <div className="sm:hidden h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 mb-3" />
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                Review Meeting Proposal
              </h3>
              <button 
                onClick={() => {
                  setShowConfirmModal(false);
                  setSelectedConfirm(null);
                  setAdminFeedback("");
                }} 
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950/20 border border-slate-200/50 dark:border-slate-800/40 rounded-xl p-4 text-xs space-y-2.5 font-semibold">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Submitted By</span>
                  <span className="font-bold text-slate-800 dark:text-white">{selectedConfirm.leader?.username}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Location</span>
                  <span className="font-bold text-slate-800 dark:text-white">{selectedConfirm.location}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Proposed Dates</span>
                    <span className="font-bold text-slate-800 dark:text-white">{selectedConfirm.meetingDates}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Expected Attendance</span>
                    <span className="font-bold text-slate-800 dark:text-white">{selectedConfirm.expectedAttendance}</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Leader's Custom Message</span>
                  <p className="mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-xl text-slate-600 dark:text-slate-300 italic font-semibold leading-relaxed">
                    "{selectedConfirm.message}"
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-400 mb-1.5">
                  Feedback / Comments for the Leader
                </label>
                <textarea
                  rows={3}
                  value={adminFeedback}
                  onChange={(e) => setAdminFeedback(e.target.value)}
                  placeholder="e.g. Approved. Please ensure sound system arrangements are complete."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-600 transition-all font-semibold"
                />
              </div>

              <div className="flex justify-between items-center gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfirmModal(false);
                    setSelectedConfirm(null);
                    setAdminFeedback("");
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleReviewConfirmation("REJECTED")}
                    disabled={reviewSubmitting}
                    className="rounded-xl border border-red-200 hover:bg-red-50 dark:border-red-900/35 dark:hover:bg-red-950/20 text-xs font-bold uppercase tracking-wider text-red-500 px-4 py-2.5 disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => handleReviewConfirmation("APPROVED")}
                    disabled={reviewSubmitting}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer shadow-md active:scale-[0.98] transition-all"
                  >
                    Approve
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </PullToRefresh>
    </DashboardLayout>
  );
}
