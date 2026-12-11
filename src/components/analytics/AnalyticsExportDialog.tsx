"use client";

import React, { useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Download, FileSpreadsheet, FileText, Loader2, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { saveOrShareBinaryFile, triggerNativeHaptic } from "@/lib/native/native-downloads";
import {
  AnalyticsQueryFilters,
  DetailedMeetingRecord,
  EnterpriseAnalyticsPayload,
} from "@/lib/analytics-types";

interface AnalyticsExportDialogProps {
  open: boolean;
  onClose: () => void;
  data: EnterpriseAnalyticsPayload;
  filters: AnalyticsQueryFilters;
  visiblePageRecords: DetailedMeetingRecord[];
  buildQueryString: (f: AnalyticsQueryFilters) => string;
}

function escapeCsv(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function AnalyticsExportDialog({
  open,
  onClose,
  data,
  filters,
  visiblePageRecords,
  buildQueryString,
}: AnalyticsExportDialogProps) {
  const [exportScope, setExportScope] = useState<"full" | "page">("full");
  const [downloading, setDownloading] = useState<string | null>(null);

  if (!open) return null;

  const targetRecords = exportScope === "page" ? visiblePageRecords : data.meetings;

  const handleServerDownload = async (format: "xlsx" | "csv") => {
    if (format === "csv" && exportScope === "page") {
      // Client-side CSV for current visible page
      const headers = [
        "Meeting ID",
        "Church / Ministry",
        "Convener",
        "Date (IST)",
        "State",
        "Region / Part",
        "Zone",
        "District",
        "Coordinator",
        "Status",
        "Members",
        "Pastors",
        "Total Attendance",
        "Followers",
      ];
      const rows = targetRecords.map((m) =>
        [
          m.meetingReferenceId || m.reportId,
          m.churchMinistryName,
          m.convenerName,
          m.istDateStr,
          m.state,
          m.part,
          m.zone,
          m.district,
          m.coordinatorName,
          m.operationalStatus,
          m.membersAttended ?? "",
          m.pastorsAttended ?? "",
          m.totalAttended ?? "",
          m.followingWcmMembersCount ?? "",
        ]
          .map(escapeCsv)
          .join(",")
      );
      const blob = new Blob([[headers.map(escapeCsv).join(","), ...rows].join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      await saveOrShareBinaryFile({
        blob,
        fileName: `wcm-analytics-page-${data.period.startDateStr}.csv`,
        shareTitle: "WCM Analytics CSV Export",
      });
      await triggerNativeHaptic("light");
      toast.success(`Exported ${targetRecords.length} visible row(s) as CSV`);
      onClose();
      return;
    }

    try {
      setDownloading(format);
      const qs = buildQueryString(filters);
      const res = await fetch(`/api/analytics/export?${qs}&format=${format}`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      await saveOrShareBinaryFile({
        blob,
        fileName: `wcm-analytics-${data.period.startDateStr}-to-${data.period.endDateStr}.${format}`,
        shareTitle: `WCM Analytics ${format.toUpperCase()} Report`,
      });
      await triggerNativeHaptic("light");
      toast.success(`Downloaded ${format.toUpperCase()} report`);
      onClose();
    } catch {
      toast.error(`Failed to export ${format.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  const handlePdfExport = async () => {
    try {
      setDownloading("pdf");
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();

      // Header Banner
      doc.setFillColor(11, 18, 33);
      doc.rect(0, 0, pageW, 64, "F");
      doc.setTextColor(230, 207, 160);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("WCM — THE WAR OF CARMEL MINISTRIES", 32, 26);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Ministry Intelligence Report  |  Period: ${data.period.label} (${data.period.startDateStr} to ${data.period.endDateStr})  |  Scope: ${data.scopeLabel}`,
        32,
        46
      );

      // Summary KPIs
      doc.setTextColor(24, 24, 27);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Executive Summary (Approval-Aware Metrics)", 32, 86);

      autoTable(doc, {
        startY: 94,
        theme: "grid",
        headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 8 },
        bodyStyles: { fontSize: 8 },
        head: [[
          "Scheduled",
          "Completed",
          "Pending",
          "Approved Attendance",
          "Members",
          "Pastors",
          "Total Headcount",
          "Avg Attendance",
          "WCM Followers",
          "Fellowship Yes",
        ]],
        body: [[
          data.kpis.totalAssignedMeetings,
          data.kpis.completedMeetings,
          data.kpis.pendingMeetings,
          data.kpis.approvedAttendanceCount,
          data.kpis.totalMembersAttended,
          data.kpis.totalPastorsAttended,
          data.kpis.totalAttendance,
          data.kpis.avgAttendance,
          data.kpis.totalWcmFollowers,
          data.kpis.fellowshipInterestedCount,
        ]],
      });

      const afterKpiY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 18 : 150;
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(
        `Detailed Meeting Records (${exportScope === "page" ? "Current Page" : "Complete Filtered Dataset"}: ${targetRecords.length})`,
        32,
        afterKpiY
      );

      autoTable(doc, {
        startY: afterKpiY + 8,
        theme: "striped",
        headStyles: { fillColor: [11, 18, 33], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        head: [[
          "Meeting ID",
          "Church / Ministry",
          "Date (IST)",
          "Area / Location",
          "Coordinator",
          "Status",
          "Members",
          "Pastors",
          "Total",
          "Followers",
          "Outcome",
        ]],
        body: targetRecords.map((m) => [
          m.meetingReferenceId || m.reportId,
          m.churchMinistryName,
          m.istDateStr,
          `${m.areaLabel} (${m.district || m.state})`,
          m.coordinatorName,
          m.operationalStatus.replace(/_/g, " "),
          m.membersAttended ?? "—",
          m.pastorsAttended ?? "—",
          m.totalAttended ?? "—",
          m.followingWcmMembersCount ?? "—",
          m.overallMeetingOutcome,
        ]),
        didDrawPage: (hookData) => {
          const pageCount = doc.getNumberOfPages();
          doc.setFontSize(8);
          doc.setTextColor(120, 120, 130);
          doc.text(
            `Generated ${new Date().toLocaleString()}  |  Page ${hookData.pageNumber} of ${pageCount}`,
            32,
            doc.internal.pageSize.getHeight() - 18
          );
        },
      });

      const pdfBlob = doc.output("blob");
      await saveOrShareBinaryFile({
        blob: pdfBlob,
        fileName: `wcm-ministry-intelligence-${data.period.startDateStr}.pdf`,
        shareTitle: "WCM Ministry Intelligence PDF Report",
      });
      await triggerNativeHaptic("light");
      toast.success("PDF report downloaded");
      onClose();
    } catch {
      toast.error("Failed to generate PDF");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn">
      <div className="w-full max-w-md bg-card border-t sm:border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden pb-[var(--sab)] sm:pb-0">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Export Analytics Report</h3>
            <p className="text-[11px] text-muted-foreground">
              {data.period.label} • {data.meetings.length} filtered record(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Dialog"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-muted flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Dataset Scope (for CSV & PDF)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportScope("full")}
                className={`h-9 rounded-xl border text-xs font-semibold cursor-pointer ${
                  exportScope === "full"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground"
                }`}
              >
                Full Filtered ({data.meetings.length})
              </button>
              <button
                type="button"
                onClick={() => setExportScope("page")}
                className={`h-9 rounded-xl border text-xs font-semibold cursor-pointer ${
                  exportScope === "page"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground"
                }`}
              >
                Current Page ({visiblePageRecords.length})
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={Boolean(downloading)}
              onClick={handlePdfExport}
              className="w-full h-11 px-4 rounded-xl bg-[#0B1221] hover:bg-slate-900 text-white text-xs font-semibold flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#E6CFA0]" />
                WCM Branded PDF Report
              </span>
              {downloading === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </button>

            <button
              type="button"
              disabled={Boolean(downloading)}
              onClick={() => handleServerDownload("xlsx")}
              className="w-full h-11 px-4 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Multi-Sheet Excel Workbook (.xlsx)
              </span>
              {downloading === "xlsx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </button>

            <button
              type="button"
              disabled={Boolean(downloading)}
              onClick={() => handleServerDownload("csv")}
              className="w-full h-11 px-4 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                Spreadsheet CSV ({exportScope === "page" ? "Current Page" : "Full Filtered"})
              </span>
              {downloading === "csv" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                window.print();
              }}
              className="w-full h-10 px-4 rounded-xl border border-border bg-muted/40 hover:bg-muted text-foreground text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print View
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
