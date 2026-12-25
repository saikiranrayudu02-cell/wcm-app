"use client";

import React, { useState } from "react";
import {
  Droplet,
  Eye,
  Home,
  KeyRound,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Power,
  Trash2,
} from "lucide-react";
import { RoleBadge } from "@/components/role-badge";
import { AppBottomSheet } from "@/components/ui/app-primitives";

export interface PeopleDirectoryProps {
  users: any[];
  loading: boolean;
  emptyMessage?: string;
  onEditUser: (u: any) => void;
  onResetPassword?: (u: any) => void;
  onToggleStatus?: (u: any) => void;
  onDeleteUser?: (id: string) => void;
}

export function getInitials(name?: string | null, username?: string | null) {
  const src = (name || username || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function formatGeoSummary(u: any) {
  if (u.role === "ADMIN") return "National HQ";
  return (
    [u.displayState || u.state, u.displayZone || u.zone, u.displayDistrict || u.district]
      .filter(Boolean)
      .join(" • ") || "Unassigned"
  );
}

export function PeopleDirectory({
  users,
  loading,
  emptyMessage = "No users found.",
  onEditUser,
  onResetPassword,
  onToggleStatus,
  onDeleteUser,
}: PeopleDirectoryProps) {
  const [profileUser, setProfileUser] = useState<any | null>(null);
  const [actionMenuUser, setActionMenuUser] = useState<any | null>(null);

  return (
    <>
      <div className="bg-card border border-border/70 rounded-2xl shadow-2xs overflow-hidden text-left">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            <span className="text-xs font-medium">Loading directory...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground font-medium">
            {emptyMessage}
          </div>
        ) : (
          <>
            {/* Mobile Compact Directory Rows (< md) */}
            <div className="contact-rows md:hidden divide-y divide-border/60">
              {users.map((u) => {
                const isActive = u.isActive !== false;
                return (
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
                      !isActive ? "bg-red-50/30 dark:bg-red-950/10" : ""
                    }`}
                  >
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
                        title={isActive ? "Active" : "Deactivated"}
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${
                          isActive ? "bg-emerald-500" : "bg-red-500"
                        }`}
                      />
                    </div>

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
                        <span
                          className={
                            isActive
                              ? "text-emerald-600 dark:text-emerald-400 font-medium shrink-0"
                              : "text-red-500 font-medium shrink-0"
                          }
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Actions for ${u.name || u.username}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionMenuUser(u);
                      }}
                      className="h-10 w-10 -mr-1 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 cursor-pointer"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Desktop / Tablet Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b border-border text-foreground font-semibold text-xs">
                    <th className="px-5 py-3.5">Person</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Hierarchy Assignment</th>
                    <th className="px-5 py-3.5">Parent Zonal Leader</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  {users.map((u) => {
                    const isActive = u.isActive !== false;
                    return (
                      <tr
                        key={u.id}
                        onClick={() => setProfileUser(u)}
                        className={`transition-colors cursor-pointer ${
                          isActive
                            ? "hover:bg-accent/40"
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
                              <span className="font-semibold text-foreground block truncate">
                                {u.name || u.username}
                              </span>
                              <span className="text-[11px] text-muted-foreground block font-medium">
                                @{u.username}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <RoleBadge role={u.role} size="sm" />
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-muted-foreground">
                          {u.role === "ADMIN" ? (
                            <span>National Headquarters</span>
                          ) : (
                            <div className="space-y-0.5">
                              <span className="font-semibold block text-foreground">
                                {u.displayState || u.state || "All States"}
                              </span>
                              {(u.displayZone || u.zone) && (
                                <span className="text-[11px] block">
                                  Zone: {u.displayZone || u.zone}
                                </span>
                              )}
                              {(u.displayDistrict || u.district) && (
                                <span className="text-[10px] block">
                                  District: {u.displayDistrict || u.district}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {u.role === "COORDINATOR" ? (
                            u.parentZonalLeader ? (
                              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300">
                                <span className="font-semibold block text-[11px]">
                                  {u.parentZonalLeader.name}
                                </span>
                                <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400 block">
                                  @{u.parentZonalLeader.username}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                Unassigned
                              </span>
                            )
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {isActive ? (
                            <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-300 border border-red-500/30">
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
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer transition-colors"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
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
        subtitle={
          actionMenuUser
            ? `@${actionMenuUser.username} • ${formatGeoSummary(actionMenuUser)}`
            : undefined
        }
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
                onEditUser(target);
              }}
              className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-foreground hover:bg-accent transition-colors cursor-pointer text-left"
            >
              <Pencil className="h-4 w-4 text-muted-foreground" />
              <span>Edit User Details</span>
            </button>
            {onResetPassword && (
              <button
                type="button"
                onClick={() => {
                  const target = actionMenuUser;
                  setActionMenuUser(null);
                  onResetPassword(target);
                }}
                className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer text-left"
              >
                <KeyRound className="h-4 w-4" />
                <span>Reset Password</span>
              </button>
            )}
            {onToggleStatus && actionMenuUser.role !== "ADMIN" && (
              <button
                type="button"
                onClick={() => {
                  const target = actionMenuUser;
                  setActionMenuUser(null);
                  onToggleStatus(target);
                }}
                className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer text-left ${
                  actionMenuUser.isActive !== false
                    ? "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                }`}
              >
                <Power className="h-4 w-4" />
                <span>
                  {actionMenuUser.isActive !== false ? "Deactivate Account" : "Activate Account"}
                </span>
              </button>
            )}
            {onDeleteUser && actionMenuUser.role !== "ADMIN" && (
              <button
                type="button"
                onClick={() => {
                  const targetId = actionMenuUser.id;
                  setActionMenuUser(null);
                  onDeleteUser(targetId);
                }}
                className="w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer text-left"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete User</span>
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
                  onEditUser(target);
                }}
                className="flex-1 h-11 rounded-xl border border-border bg-background hover:bg-accent text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              {onResetPassword && (
                <button
                  type="button"
                  onClick={() => {
                    const target = profileUser;
                    setProfileUser(null);
                    onResetPassword(target);
                  }}
                  className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Password</span>
                </button>
              )}
              {onToggleStatus && profileUser.role !== "ADMIN" && (
                <button
                  type="button"
                  onClick={() => {
                    const target = profileUser;
                    setProfileUser(null);
                    onToggleStatus(target);
                  }}
                  className={`h-11 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    profileUser.isActive !== false
                      ? "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100"
                      : "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{profileUser.isActive !== false ? "Deactivate" : "Activate"}</span>
                </button>
              )}
              {onDeleteUser && profileUser.role !== "ADMIN" && (
                <button
                  type="button"
                  onClick={() => {
                    const targetId = profileUser.id;
                    setProfileUser(null);
                    onDeleteUser(targetId);
                  }}
                  className="h-11 px-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          ) : undefined
        }
      >
        {profileUser && (
          <div className="space-y-4">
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
                      profileUser.isActive !== false
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-red-500/15 text-red-600 dark:text-red-400"
                    }`}
                  >
                    {profileUser.isActive !== false ? "Active" : "Deactivated"}
                  </span>
                </div>
              </div>
            </div>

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
                <span className="font-medium text-foreground truncate">
                  {profileUser.email || "Not provided"}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  Assignment
                </span>
                <span className="font-medium text-foreground text-right">
                  {formatGeoSummary(profileUser)}
                </span>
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
    </>
  );
}
