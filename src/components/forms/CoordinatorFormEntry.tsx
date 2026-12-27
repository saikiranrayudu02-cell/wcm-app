"use client";

import { toast } from "sonner";
import { canLeaveForm } from "@/lib/leave-form";
import { loadReportPages } from "@/lib/report-pages";
import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Inbox, Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard-layout";
import { MeetingWorkspace } from "@/components/forms/MeetingWorkspace";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";

interface CoordinatorFormEntryProps {
  step: 1 | 2 | 3;
  title: string;
}

export function CoordinatorFormEntry({ step, title }: CoordinatorFormEntryProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitId =
    searchParams.get("meetingId") ||
    searchParams.get("reportId") ||
    searchParams.get("id") ||
    "";

  const [reports, setReports] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>(explicitId);
  const [loading, setLoading] = useState(!explicitId);

  useEffect(() => {
    if (explicitId) {
      setSelectedId(explicitId);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await loadReportPages();
        if (!cancelled) {
          setReports(data);
          if (data.length > 0) {
            if (step === 1) {
              const editable = data.find((r) =>
                ["PENDING", "REJECTED"].includes(r.verificationStatus)
              );
              setSelectedId((editable || data[0]).id);
            } else {
              const unlocked = data.find((r) =>
                isVerificationFinallyApproved(r.verificationStatus)
              );
              setSelectedId((unlocked || data[0]).id);
            }
          }
        }
      } catch {
        if (!cancelled) toast.error("Could not load meetings. Please retry.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [explicitId, step]);

  return (
    <DashboardLayout>
      <div className="space-y-4 text-left">
        {/* Selector only when no explicit ID was requested */}
        {!explicitId && !loading && reports.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-foreground">{title} — Select Meeting:</span>
            <select
              value={selectedId}
              onChange={(e) => { if (canLeaveForm()) setSelectedId(e.target.value); }}
              className="h-10 rounded-xl border border-border bg-input px-3 text-xs font-medium text-foreground max-w-full sm:max-w-xs"
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.meetingReferenceId || r.reportId} — {r.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <span className="text-xs text-muted-foreground">Loading your meetings...</span>
          </div>
        ) : !selectedId ? (
          <div className="adaptive-panel p-8 rounded-2xl border border-border bg-card text-center space-y-3">
            <Inbox className="h-8 w-8 text-muted-foreground mx-auto" />
            <h3 className="text-sm font-bold text-foreground">
              No Started Meeting Selected
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Start Verification from your Received Meetings page to initialize a Meeting workspace.
            </p>
            <button
              type="button"
              onClick={() => router.push("/coordinator/received-meetings")}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover cursor-pointer"
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Go to Received Meetings</span>
            </button>
          </div>
        ) : (
          <MeetingWorkspace key={selectedId}
            targetId={selectedId}
            initialStep={step}
            backHref="/coordinator/dashboard"
          />
        )}
      </div>
    </DashboardLayout>
  );
}
