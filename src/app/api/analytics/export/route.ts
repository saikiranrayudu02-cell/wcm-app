import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireActiveSession } from "@/lib/auth-guards";
import { computeEnterpriseAnalytics, parseAnalyticsFiltersFromUrl } from "@/lib/analytics-engine";

export const dynamic = "force-dynamic";

function sanitizeSpreadsheetCell(value: unknown): string | number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined) return "";
  const str = String(value);
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvField(value: unknown): string {
  const safe = String(sanitizeSpreadsheetCell(value));
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["STATE_LEADER", "ZONE_LEADER", "ADMIN", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;

    const parsed = parseAnalyticsFiltersFromUrl(request.url);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "xlsx").toLowerCase();
    if (!["xlsx", "csv"].includes(format)) {
      return NextResponse.json({ error: "Invalid export format (must be xlsx or csv)" }, { status: 400 });
    }

    const data = await computeEnterpriseAnalytics(authRes.user, parsed.filters);
    const filePrefix = `wcm-analytics-${data.period.startDateStr}-to-${data.period.endDateStr}`;

    if (format === "csv") {
      const headers = [
        "Meeting ID",
        "Church / Ministry Name",
        "Convener",
        "Date (IST)",
        "State",
        "Region / Part",
        "Zone",
        "District",
        "Village",
        "Coordinator",
        "Field Executer",
        "Operational Status",
        "Verification Status",
        "Attendance Status",
        "Evaluation Status",
        "Members Attended",
        "Pastors Attended",
        "Total Attendance",
        "WCM Followers",
        "Fellowship Interest",
        "Meeting Outcome",
        "Congregation Response",
      ];

      const lines = [
        headers.map(escapeCsvField).join(","),
        ...data.meetings.map((m) =>
          [
            m.meetingReferenceId || m.reportId,
            m.churchMinistryName,
            m.convenerName,
            m.istDateStr,
            m.state,
            m.part,
            m.zone,
            m.district,
            m.village,
            m.coordinatorName,
            m.fieldExecuter,
            m.operationalStatus,
            m.verificationStatus,
            m.attendanceStatus,
            m.evaluationStatus,
            m.membersAttended ?? "",
            m.pastorsAttended ?? "",
            m.totalAttended ?? "",
            m.followingWcmMembersCount ?? "",
            m.continueFellowship === true ? "Yes" : m.continueFellowship === false ? "No" : "Not Evaluated",
            m.overallMeetingOutcome,
            m.congregationResponse,
          ]
            .map(escapeCsvField)
            .join(",")
        ),
      ];

      const csvBytes = Buffer.from(lines.join("\n"), "utf-8");
      return new NextResponse(csvBytes, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filePrefix}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Build real multi-worksheet XLSX workbook via ExcelJS
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "WCM — The War of Carmel Ministries";
    workbook.created = new Date();

    // 1. Executive Summary
    const summarySheet = workbook.addWorksheet("Executive Summary");
    summarySheet.columns = [
      { header: "Metric", key: "metric", width: 36 },
      { header: "Value", key: "value", width: 28 },
    ];
    summarySheet.addRows([
      { metric: "Platform", value: "WCM — The War of Carmel Ministries" },
      { metric: "Reporting Period", value: sanitizeSpreadsheetCell(data.period.label) },
      { metric: "Date Range (IST)", value: `${data.period.startDateStr} to ${data.period.endDateStr}` },
      { metric: "Authorized Scope", value: sanitizeSpreadsheetCell(data.scopeLabel) },
      { metric: "Total Assigned Meetings", value: data.kpis.totalAssignedMeetings },
      { metric: "Fully Completed Meetings", value: data.kpis.completedMeetings },
      { metric: "In-Progress Meetings", value: data.kpis.inProgressMeetings },
      { metric: "Pending Meetings", value: data.kpis.pendingMeetings },
      { metric: "Approved Attendance Forms", value: data.kpis.approvedAttendanceCount },
      { metric: "Members Attended (Approved)", value: data.kpis.totalMembersAttended },
      { metric: "Pastors Attended (Approved)", value: data.kpis.totalPastorsAttended },
      { metric: "Total Attendance (Approved)", value: data.kpis.totalAttendance },
      { metric: "Average Attendance (Approved)", value: data.kpis.avgAttendance },
      { metric: "Approved Evaluation Forms", value: data.kpis.approvedEvaluationCount },
      { metric: "WCM Followers (Approved)", value: data.kpis.totalWcmFollowers },
      { metric: "Fellowship Interested", value: data.kpis.fellowshipInterestedCount },
      { metric: "Generated At", value: data.lastUpdated },
    ]);

    // 2. Meeting Records
    const recordsSheet = workbook.addWorksheet("Meeting Records");
    recordsSheet.columns = [
      { header: "Meeting ID", key: "ref", width: 18 },
      { header: "Church / Ministry", key: "church", width: 28 },
      { header: "Convener", key: "convener", width: 22 },
      { header: "Date (IST)", key: "date", width: 14 },
      { header: "State", key: "state", width: 18 },
      { header: "Region / Part", key: "part", width: 18 },
      { header: "Zone", key: "zone", width: 14 },
      { header: "District", key: "district", width: 18 },
      { header: "Village", key: "village", width: 18 },
      { header: "Coordinator", key: "coord", width: 20 },
      { header: "Status", key: "status", width: 22 },
      { header: "Members", key: "members", width: 12 },
      { header: "Pastors", key: "pastors", width: 12 },
      { header: "Total Attendance", key: "total", width: 16 },
      { header: "WCM Followers", key: "followers", width: 14 },
      { header: "Fellowship", key: "fellowship", width: 14 },
      { header: "Outcome", key: "outcome", width: 24 },
    ];
    for (const m of data.meetings) {
      recordsSheet.addRow({
        ref: sanitizeSpreadsheetCell(m.meetingReferenceId || m.reportId),
        church: sanitizeSpreadsheetCell(m.churchMinistryName),
        convener: sanitizeSpreadsheetCell(m.convenerName),
        date: m.istDateStr,
        state: sanitizeSpreadsheetCell(m.state),
        part: sanitizeSpreadsheetCell(m.part),
        zone: sanitizeSpreadsheetCell(m.zone),
        district: sanitizeSpreadsheetCell(m.district),
        village: sanitizeSpreadsheetCell(m.village),
        coord: sanitizeSpreadsheetCell(m.coordinatorName),
        status: m.operationalStatus,
        members: m.membersAttended ?? "",
        pastors: m.pastorsAttended ?? "",
        total: m.totalAttended ?? "",
        followers: m.followingWcmMembersCount ?? "",
        fellowship: m.continueFellowship === true ? "Yes" : m.continueFellowship === false ? "No" : "Not Evaluated",
        outcome: sanitizeSpreadsheetCell(m.overallMeetingOutcome),
      });
    }

    // 3. Geographic Analytics
    const geoSheet = workbook.addWorksheet("Geographic Analytics");
    geoSheet.columns = [
      { header: "Area / Territory", key: "name", width: 28 },
      { header: "State", key: "state", width: 18 },
      { header: "Meetings", key: "count", width: 12 },
      { header: "Completed", key: "completed", width: 12 },
      { header: "Attendance", key: "attendance", width: 14 },
      { header: "Pastors", key: "pastors", width: 12 },
      { header: "Followers", key: "followers", width: 12 },
      { header: "Share (%)", key: "pct", width: 12 },
    ];
    for (const g of data.geographicCoverage) {
      geoSheet.addRow({
        name: sanitizeSpreadsheetCell(g.name),
        state: sanitizeSpreadsheetCell(g.state),
        count: g.count,
        completed: g.completedCount,
        attendance: g.attendance,
        pastors: g.pastors,
        followers: g.followers,
        pct: g.percentage,
      });
    }

    // 4. Leader Contribution
    const leaderSheet = workbook.addWorksheet("Leader Contribution");
    leaderSheet.columns = [
      { header: "Name", key: "name", width: 24 },
      { header: "Role", key: "role", width: 16 },
      { header: "State", key: "state", width: 18 },
      { header: "Zone", key: "zone", width: 14 },
      { header: "Assigned", key: "assigned", width: 12 },
      { header: "Completed", key: "completed", width: 12 },
      { header: "Pending", key: "pending", width: 12 },
      { header: "Attendance", key: "attendance", width: 14 },
      { header: "Followers", key: "followers", width: 12 },
      { header: "Completion (%)", key: "rate", width: 14 },
    ];
    for (const l of [
      ...data.leaders.stateLeaders,
      ...data.leaders.zonalLeaders,
      ...data.leaders.coordinators,
    ]) {
      leaderSheet.addRow({
        name: sanitizeSpreadsheetCell(l.name),
        role: l.role,
        state: sanitizeSpreadsheetCell(l.state),
        zone: sanitizeSpreadsheetCell(l.zone || ""),
        assigned: l.assignedMeetings,
        completed: l.completedMeetings,
        pending: l.pendingMeetings,
        attendance: l.totalAttendance,
        followers: l.followers,
        rate: l.completionRate,
      });
    }

    // 5. Ministry Impact
    const impactSheet = workbook.addWorksheet("Ministry Impact");
    impactSheet.columns = [
      { header: "Category", key: "category", width: 24 },
      { header: "Item", key: "item", width: 32 },
      { header: "Count", key: "count", width: 12 },
    ];
    impactSheet.addRow({ category: "Fellowship", item: "Interested", count: data.impact.fellowship.interested });
    impactSheet.addRow({ category: "Fellowship", item: "Not Interested", count: data.impact.fellowship.notInterested });
    impactSheet.addRow({ category: "Fellowship", item: "Not Evaluated", count: data.impact.fellowship.notEvaluated });
    for (const o of data.impact.outcomes) {
      impactSheet.addRow({ category: "Outcome", item: sanitizeSpreadsheetCell(o.name), count: o.count });
    }
    for (const f of data.impact.futureOpportunities) {
      impactSheet.addRow({ category: "Future Opportunity", item: sanitizeSpreadsheetCell(f.name), count: f.count });
    }

    // 6. Monthly Trends
    const trendSheet = workbook.addWorksheet("Monthly Trends");
    trendSheet.columns = [
      { header: "Month", key: "month", width: 12 },
      { header: "Meetings", key: "meetings", width: 12 },
      { header: "Completed", key: "completed", width: 12 },
      { header: "Members", key: "members", width: 12 },
      { header: "Pastors", key: "pastors", width: 12 },
      { header: "Total Attendance", key: "attendees", width: 16 },
      { header: "Followers", key: "followers", width: 12 },
    ];
    for (const t of data.barChartData) {
      trendSheet.addRow({
        month: t.month,
        meetings: t.meetings,
        completed: t.completedMeetings,
        members: t.members,
        pastors: t.pastors,
        attendees: t.attendees,
        followers: t.followers,
      });
    }

    // 7. Operational Analytics
    const opsSheet = workbook.addWorksheet("Operational Analytics");
    opsSheet.columns = [
      { header: "Form Stage", key: "label", width: 22 },
      { header: "Pending", key: "pending", width: 12 },
      { header: "Zonal Review", key: "submitted", width: 14 },
      { header: "State Review", key: "stateRev", width: 14 },
      { header: "Admin Review", key: "adminRev", width: 14 },
      { header: "Completed", key: "completed", width: 12 },
      { header: "Rejected", key: "rejected", width: 12 },
    ];
    for (const p of data.operations.pipeline) {
      opsSheet.addRow({
        label: p.label,
        pending: p.pending,
        submitted: p.submitted,
        stateRev: p.forwardedToState,
        adminRev: p.forwardedToAdmin,
        completed: p.completed,
        rejected: p.rejected,
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filePrefix}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Analytics export failed:", err);
    return NextResponse.json({ error: "Failed to export analytics" }, { status: 500 });
  }
}
