"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { DashboardLayout } from "@/components/dashboard-layout";
import { AppPermissionsAndDiagnostics } from "@/components/native/AppPermissionsAndDiagnostics";
import { deregisterPushDeviceOnLogout } from "@/lib/native/native-notification-manager";
import { useUIStore } from "@/store/ui-store";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { usePwa } from "@/components/pwa-provider";
import { formatRoleName } from "@/lib/translations";
import { formatDateIST } from "@/lib/date-ist";

interface UserProfileData {
  id: string;
  username: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  address?: string | null;
  bloodGroup?: string | null;
  role: string;
  isActive?: boolean;
  state: string | null;
  zone: string | null;
  district: string | null;
  part: string | null;
  areaLabel?: string | null;
  image: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ProfileStats {
  totalReports: number;
  totalConfirmations: number;
  unreadNotifications: number;
  contribution?: {
    assignedMeetings: number;
    completedMeetings: number;
    pendingMeetings: number;
    completionRate: number;
  };
  recentReports: {
    id: string;
    reportId: string;
    meetingId?: string;
    meetingReferenceId?: string;
    title?: string;
    churchMinistryName?: string | null;
    status: string;
    meetingDate?: string | null;
    submittedAt: string | null;
    createdAt: string;
  }[];
}

type ProfileTab = "identity" | "ministry" | "activity";

export default function ProfilePage() {
  const router = useRouter();
  const { user: authUser, setUser: setAuthUser } = useUIStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { isStandalone, isIosDevice, installApp, isInstallable } = usePwa();

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<ProfileTab>("identity");

  // Dedicated modals / sheets
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);

  // Edit Identity form state
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/users/profile");
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to load profile");
      }
      const data = await res.json();
      setProfile(data.user);
      setStats(data.stats);

      setName(data.user.name || "");
      setPhoneNumber(data.user.phoneNumber || "");
      setEmail(data.user.email || "");
      setAddress(data.user.address || "");
      setBloodGroup(data.user.bloodGroup || "");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Could not load profile details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSignOut = async () => {
    try {
      setIsLoggingOut(true);
      await deregisterPushDeviceOnLogout().catch(() => {});
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed");
      setAuthUser(null);
      toast.success("Successfully signed out");
      setShowLogoutConfirm(false);
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Sign out failed. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Proportional image optimization preserving natural facial proportions
  const processImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 960;
          let targetW = img.width;
          let targetH = img.height;
          if (Math.max(targetW, targetH) > maxDim) {
            const scale = maxDim / Math.max(targetW, targetH);
            targetW = Math.round(targetW * scale);
            targetH = Math.round(targetH * scale);
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(readerEvent.target?.result as string);
            return;
          }

          ctx.drawImage(img, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error("Failed to load image file"));
        img.src = readerEvent.target?.result as string;
      };
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WebP)");
      return;
    }

    if (file.size > 6 * 1024 * 1024) {
      toast.error("Image file size should be less than 6MB");
      return;
    }

    try {
      setUploadingPhoto(true);
      const optimizedDataUrl = await processImageFile(file);

      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: optimizedDataUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update portrait");
      }

      setProfile((prev) => (prev ? { ...prev, image: data.user.image } : data.user));
      if (authUser) {
        setAuthUser({ ...authUser, image: data.user.image });
      }
      setShowPhotoModal(false);
      toast.success("Ministry portrait updated");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemovePhoto = async () => {
    try {
      setUploadingPhoto(true);
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: null }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove portrait");
      }

      setProfile((prev) => (prev ? { ...prev, image: null } : data.user));
      if (authUser) {
        setAuthUser({ ...authUser, image: null });
      }
      setShowPhotoModal(false);
      toast.success("Portrait removed");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to remove photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Full name cannot be empty");
      return;
    }
    if (!email.trim()) {
      toast.error("Email address cannot be empty");
      return;
    }

    try {
      setSavingProfile(true);
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phoneNumber: phoneNumber.trim() || null,
          email: email.trim(),
          address: address.trim() || null,
          bloodGroup: bloodGroup.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile");
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              name: data.user.name,
              email: data.user.email,
              phoneNumber: data.user.phoneNumber,
              address: address.trim() || null,
              bloodGroup: bloodGroup.trim() || null,
              updatedAt: data.user.updatedAt,
            }
          : data.user
      );

      if (authUser) {
        setAuthUser({
          ...authUser,
          name: data.user.name,
          email: data.user.email,
        });
      }

      setShowEditModal(false);
      toast.success("Identity details updated");
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword) {
      toast.error("Please enter your current password");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match");
      return;
    }

    try {
      setSavingPassword(true);
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update password");
      }

      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowSecurityModal(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to change password");
    } finally {
      setSavingPassword(false);
    }
  };

  const getInitials = (text?: string) => {
    if (!text) return "W";
    return text
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getStatusBadgeClasses = (status: string) => {
    if (status === "APPROVED" || status === "COMPLETED") {
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
    }
    if (status === "REJECTED") {
      return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25";
    }
    return "bg-blue-600/10 text-blue-700 dark:text-blue-300 border-blue-500/25";
  };

  const contribution = stats?.contribution;
  const assignedCount = contribution?.assignedMeetings ?? stats?.totalReports ?? 0;
  const completedCount = contribution?.completedMeetings ?? 0;
  const pendingCount = contribution?.pendingMeetings ?? Math.max(0, assignedCount - completedCount);
  const completionRate = contribution?.completionRate ?? 0;

  return (
    <DashboardLayout>
      <div className="account-screen max-w-5xl mx-auto pb-8 overflow-x-hidden">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Loading Ministry Identity
            </span>
          </div>
        ) : profile ? (
          <div className="bg-[#FAF9F5] dark:bg-[#14161B] border border-border rounded-2xl overflow-hidden shadow-sm">
            {/* Hidden portrait file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoSelect}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* LEFT / TOP COLUMN: Signature Portrait + Compact Identity + Unified Contribution */}
              <div className="lg:col-span-5 lg:border-r border-border flex flex-col">
                {/* 1. Signature Portrait Header (~25% mobile viewport, full-width editorial frame) */}
                <div className="account-photo relative w-full h-[25dvh] min-h-[196px] max-h-[260px] lg:h-[290px] lg:max-h-[290px] bg-[#0B1221] overflow-hidden select-none">
                  {profile.image ? (
                    <img
                      src={profile.image}
                      alt={profile.name}
                      className="w-full h-full object-cover object-[50%_20%]"
                    />
                  ) : (
                    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0B1221]">
                      <img
                        src="/wcm-brand-banner.jpg"
                        alt="WCM Ministry"
                        className="absolute inset-0 w-full h-full object-cover opacity-20"
                      />
                      <div className="relative z-10 flex flex-col items-center gap-2">
                        <div className="h-16 w-16 rounded-xl border border-[#C8A45D]/50 bg-[#0B1221]/85 flex items-center justify-center text-xl font-bold tracking-wider text-[#E6CFA0]">
                          {getInitials(profile.name || profile.username)}
                        </div>
                        <span className="text-[10px] uppercase tracking-[0.22em] text-slate-300/75 font-medium">
                          No Portrait Uploaded
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Subtle editorial gradient scrims for legibility */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B1221]/85 via-[#0B1221]/35 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B1221]/90 via-[#0B1221]/40 to-transparent" />

                  {/* Minimal top navigation & understated WCM branding */}
                  <div className="absolute inset-x-0 top-0 p-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go Back"
                        className="h-9 w-9 rounded-lg bg-[#0B1221]/70 hover:bg-[#0B1221] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src="/wcm-logo.png"
                          alt="WCM"
                          className="h-6 w-6 rounded object-cover border border-[#C8A45D]/40 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#E6CFA0] truncate">
                            WCM — The War of Carmel Ministries
                          </p>
                          <p className="text-[10px] text-slate-300/85 truncate">
                            The Man on God&apos;s Mission
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Compact photo-editing action */}
                    <button
                      type="button"
                      onClick={() => setShowPhotoModal(true)}
                      disabled={uploadingPhoto}
                      className="h-9 px-2.5 rounded-lg bg-[#0B1221]/75 hover:bg-[#0B1221] border border-[#C8A45D]/45 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E6CFA0]" />
                      ) : (
                        <Camera className="h-3.5 w-3.5 text-[#E6CFA0]" />
                      )}
                      <span>Photo</span>
                    </button>
                  </div>

                  {/* Subtle bottom champagne-gold hairline */}
                  <div className="absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#C8A45D]/70 to-transparent" />
                </div>

                {/* 2. Compact Ministry Identity */}
                <div className="account-name p-4 sm:p-5 border-b border-border space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
                        {profile.name}
                      </h1>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">
                        @{profile.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEditModal(true)}
                      className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="h-3.5 w-3.5 text-primary" />
                      <span>Edit Identity</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground pt-0.5">
                    <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {formatRoleName(profile.role)}
                    </span>
                    {profile.part && (
                      <>
                        <span aria-hidden="true" className="text-border">•</span>
                        <span className="text-foreground font-medium">{profile.part}</span>
                      </>
                    )}
                    {profile.zone && (
                      <>
                        <span aria-hidden="true" className="text-border">•</span>
                        <span>{profile.zone}</span>
                      </>
                    )}
                    {profile.district && (
                      <>
                        <span aria-hidden="true" className="text-border">•</span>
                        <span>{profile.district}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* 3. Unified Ministry Contribution */}
                <div className="p-4 sm:p-5 border-b lg:border-b-0 border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Ministry Contribution
                    </span>
                    <span className="text-[11px] font-semibold text-foreground tabular-nums">
                      {completionRate}% Complete
                    </span>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card/80">
                    <div className="py-2.5 px-3 text-center">
                      <p className="text-base sm:text-lg font-bold text-foreground tabular-nums">
                        {assignedCount}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Assigned
                      </p>
                    </div>
                    <div className="py-2.5 px-3 text-center">
                      <p className="text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {completedCount}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Completed
                      </p>
                    </div>
                    <div className="py-2.5 px-3 text-center">
                      <p className="text-base sm:text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {pendingCount}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Pending
                      </p>
                    </div>
                  </div>

                  {/* Thin completion progress indicator */}
                  <div className="h-1 w-full rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1D4ED8] to-[#C8A45D] transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, completionRate))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* RIGHT / BOTTOM COLUMN: 3 Segmented Tabs + Compact Action Dock */}
              <div className="lg:col-span-7 flex flex-col justify-between">
                <div>
                  {/* 4. Compact Segmented Tabs */}
                  <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-border">
                    <div
                      role="tablist"
                      aria-label="Profile Information Tabs"
                      className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-muted/60 border border-border"
                    >
                      {(
                        [
                          { id: "identity", label: "Identity" },
                          { id: "ministry", label: "Ministry" },
                          { id: "activity", label: "Activity" },
                        ] as const
                      ).map((tab) => {
                        const active = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            role="tab"
                            type="button"
                            aria-selected={active}
                            onClick={() => setActiveTab(tab.id)}
                            className={`h-9 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                              active
                                ? "bg-card text-foreground shadow-xs border border-border/80"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tab Panels — only active tab renders */}
                  <div className="p-4 sm:p-6 min-h-[260px]">
                    {activeTab === "identity" && (
                      <dl className="divide-y divide-border text-sm">
                        <InfoRow label="Full Name" value={profile.name} />
                        <InfoRow label="Username" value={`@${profile.username}`} mono />
                        <InfoRow label="Mobile Number" value={profile.phoneNumber || "Not provided"} />
                        <InfoRow label="Email Address" value={profile.email} />
                        <InfoRow label="Blood Group" value={profile.bloodGroup || "Not specified"} />
                        <InfoRow label="Residential Address" value={profile.address || "Not provided"} />
                      </dl>
                    )}

                    {activeTab === "ministry" && (
                      <dl className="divide-y divide-border text-sm">
                        <InfoRow label="State" value={profile.state || "Not assigned"} />
                        <InfoRow label="Region / Part" value={profile.part || "Not assigned"} />
                        <InfoRow label="Zone" value={profile.zone || "Not assigned"} />
                        <InfoRow label="District" value={profile.district || "Not assigned"} />
                        <InfoRow label="Assigned Role" value={formatRoleName(profile.role)} />
                        <InfoRow
                          label="Member Since"
                          value={new Date(profile.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        />
                        <div className="py-3 flex items-center justify-between gap-4">
                          <dt className="text-xs font-medium text-muted-foreground">Account Status</dt>
                          <dd>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                                profile.isActive !== false
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  profile.isActive !== false ? "bg-emerald-500" : "bg-rose-500"
                                }`}
                              />
                              {profile.isActive !== false ? "Active" : "Inactive"}
                            </span>
                          </dd>
                        </div>
                      </dl>
                    )}

                    {activeTab === "activity" && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground pb-2 border-b border-border">
                          <span>
                            Reports: <strong className="text-foreground">{stats?.totalReports ?? 0}</strong>
                          </span>
                          <span>
                            Confirmations: <strong className="text-foreground">{stats?.totalConfirmations ?? 0}</strong>
                          </span>
                        </div>

                        {stats?.recentReports && stats.recentReports.length > 0 ? (
                          <div className="divide-y divide-border">
                            {stats.recentReports.map((item) => (
                              <div
                                key={`${item.id}-${item.meetingReferenceId || item.reportId}`}
                                className="py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                                      {item.meetingReferenceId || item.reportId}
                                    </span>
                                    <span className="text-xs font-semibold text-foreground truncate">
                                      {item.title || item.churchMinistryName || item.meetingReferenceId || item.reportId}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground mt-0.5">
                                    {formatDateIST(item.meetingDate || item.submittedAt || item.createdAt) || "Date pending"}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide border shrink-0 ${getStatusBadgeClasses(
                                    item.status
                                  )}`}
                                >
                                  {item.status.replace(/_/g, " ")}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-10 text-center text-xs text-muted-foreground">
                            No authorized Meeting activity recorded yet.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 5. Compact Action Dock */}
                <div className="account-actions px-4 sm:px-6 py-4 border-t border-border bg-card/60">
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSecurityModal(true)}
                      className="h-11 px-3 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Shield className="h-4 w-4 text-primary shrink-0" />
                      <span>Security</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPreferencesModal(true)}
                      className="h-11 px-3 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="h-4 w-4 text-[#C8A45D] shrink-0" />
                      <span>Preferences</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(true)}
                      className="h-11 px-3 rounded-xl border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/15 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Unable to load Ministry Profile.
          </div>
        )}
      </div>

      {/* MODAL 1: Photo Management */}
      {showPhotoModal && profile && (
        <ModalSheet title="Ministry Portrait" onClose={() => setShowPhotoModal(false)}>
          <div className="space-y-4">
            <div className="w-full h-56 rounded-xl overflow-hidden bg-[#0B1221] border border-border flex items-center justify-center">
              {profile.image ? (
                <img
                  src={profile.image}
                  alt={profile.name}
                  className="w-full h-full object-cover object-[50%_20%]"
                />
              ) : (
                <span className="text-2xl font-bold text-[#E6CFA0]">
                  {getInitials(profile.name || profile.username)}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Upload a clear portrait photo (JPG, PNG, or WebP up to 6MB). Proportions are preserved automatically.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {profile.image ? "Replace Photo" : "Upload Photo"}
              </button>
              {profile.image && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="h-11 px-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-rose-500/20 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </ModalSheet>
      )}

      {/* MODAL 2: Edit Identity */}
      {showEditModal && profile && (
        <ModalSheet title="Edit Identity" onClose={() => setShowEditModal(false)}>
          <form onSubmit={handleUpdateProfile} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Blood Group
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Not Specified</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Residential Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, city, pin code"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="h-10 px-4 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Identity
              </button>
            </div>
          </form>
        </ModalSheet>
      )}

      {/* MODAL 3: Security (Password Management) */}
      {showSecurityModal && (
        <ModalSheet title="Account Security" onClose={() => setShowSecurityModal(false)}>
          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background pl-3 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                New Password (min 6 chars)
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background pl-3 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background pl-3 pr-10 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSecurityModal(false)}
                className="h-10 px-4 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                Update Password
              </button>
            </div>
          </form>
        </ModalSheet>
      )}

      {/* MODAL 4: Preferences (Theme + PWA) */}
      {showPreferencesModal && (
        <ModalSheet title="Preferences & App" onClose={() => setShowPreferencesModal(false)}>
          <div className="space-y-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Appearance Theme
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "light", label: "Light", icon: Sun },
                    { id: "dark", label: "Dark", icon: Moon },
                    { id: "system", label: "System", icon: Monitor },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = mounted && theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      aria-pressed={active}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className={`h-11 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                WCM Mobile Application
              </p>
              {isStandalone ? (
                <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Running as installed WCM app.</span>
                </div>
              ) : isIosDevice ? (
                <div className="p-3 rounded-xl border border-border bg-muted/40 text-xs text-muted-foreground flex items-start gap-2">
                  <Smartphone className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    Tap <strong className="text-foreground">Share</strong> in Safari and choose{" "}
                    <strong className="text-foreground">Add to Home Screen</strong>.
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={installApp}
                  className="w-full h-11 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4 text-primary" />
                  <span>{isInstallable ? "Install WCM App" : "Install / Add App Shortcut"}</span>
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-border">
              <AppPermissionsAndDiagnostics userRole={profile?.role || authUser?.role || "COORDINATOR"} />
            </div>
          </div>
        </ModalSheet>
      )}

      {/* MODAL 5: Sign Out Confirmation */}
      {showLogoutConfirm && (
        <ModalSheet title="Confirm Sign Out" onClose={() => setShowLogoutConfirm(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sign out of your WCM Ministry session on this device?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setShowLogoutConfirm(false)}
                className="h-10 px-4 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleSignOut}
                className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoggingOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                Sign Out
              </button>
            </div>
          </div>
        </ModalSheet>
      )}
    </DashboardLayout>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="py-3 flex items-start justify-between gap-4">
      <dt className="text-xs font-medium text-muted-foreground shrink-0">{label}</dt>
      <dd
        className={`text-xs sm:text-sm font-semibold text-foreground text-right break-words ${
          mono ? "font-mono" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function ModalSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn">
      <div className="account-sheet w-full max-w-md bg-card border-t sm:border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheetSlideUp sm:animate-modal pb-[max(1rem,var(--sab))] sm:pb-0">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-border" />
        </div>
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground tracking-tight">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
