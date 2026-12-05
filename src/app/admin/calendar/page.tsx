"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard-layout";
import { useUIStore } from "@/store/ui-store";
import { 
  Calendar as CalendarIcon, RefreshCw, PhoneCall, ShieldCheck, 
  ArrowLeft, CheckCircle2, Clock, CalendarDays, Search,
  Sparkles, Layers
} from "lucide-react";
import { toast } from "sonner";
import { CompletedVerificationsCalendar } from "@/components/completed-verifications-calendar";

export default function AdminCalendarPage() {
  const router = useRouter();
  const { user } = useUIStore();

  const [loading, setLoading] = useState(true);
  const [verifications, setVerifications] = useState<any[]>([]);

  const fetchVerifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/verifications/completed");
      if (!res.ok) {
        if (res.status === 403) {
          toast.error("Unauthorized: Admin access required.");
          router.push("/login");
          return;
        }
        throw new Error();
      }
      const data = await res.json();
      setVerifications(data.verifications || []);
    } catch (err) {
      toast.error("Failed to load calendar events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVerifications();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-2.5">
        {/* Compact Operational Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <h1 className="text-sm sm:text-base font-black text-foreground tracking-tight truncate">
              Outreach Calendar
            </h1>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              Live Schedule
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => fetchVerifications()}
              disabled={loading}
              title="Refresh"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border/60 bg-card hover:bg-accent/80 text-foreground/80 text-xs font-bold transition-all cursor-pointer min-h-8"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
              <span className="hidden md:inline">Refresh</span>
            </button>
            <button
              onClick={() => router.push("/admin/completed-verifications")}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border/60 bg-card hover:bg-accent/80 text-foreground/80 text-xs font-bold transition-all cursor-pointer min-h-8"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Verifications</span>
            </button>
            <button
              onClick={() => router.push("/admin/calling-center")}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shadow-xs hover:opacity-95 min-h-8"
              style={{ background: "var(--gradient-accent)" }}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Calling Center</span>
            </button>
          </div>
        </div>

        {/* Interactive Calendar Component - Appears 1st! */}
        <CompletedVerificationsCalendar
          verifications={verifications}
          loading={loading}
          onRefreshVerifications={fetchVerifications}
          canEdit={true}
        />
      </div>
    </DashboardLayout>
  );
}

