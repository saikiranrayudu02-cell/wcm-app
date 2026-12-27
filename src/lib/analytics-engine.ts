import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth-guards";
import { formatDateIST, parseAuthoritativeDateIST } from "@/lib/date-ist";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import {
  buildZonePartMap,
  resolveAuthoritativeCoordinator,
  resolveMeetingDisplayTitle,
} from "@/lib/meeting-workflow";
import {
  AnalyticsFilterOptions,
  AnalyticsPeriodMode,
  AnalyticsQueryFilters,
  AnalyticsSummaryKpis,
  AnomalyIndicatorItem,
  CallingCenterAnalytics,
  DetailedMeetingRecord,
  EnterpriseAnalyticsPayload,
  ForecastSummary,
  FormPipelineCounts,
  GeoGroupBy,
  GeographicCoverageItem,
  GrowthComparisonBlock,
  GrowthMetricDelta,
  LeaderAnalyticsItem,
  MinistryImpactAnalytics,
  MonthlyTrendPoint,
  OperationalMeetingStatus,
  ProcessingTimeMetric,
  SmartInsightItem,
  StatusDistributionItem,
  UserRole,
} from "@/lib/analytics-types";

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const MONTH_NAMES_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getTodayIST(): { dateStr: string; year: number; month: number; day: number } {
  const dateStr = formatDateIST(new Date()) || new Date().toISOString().slice(0, 10);
  const [y, m, d] = dateStr.split("-").map(Number);
  return { dateStr, year: y, month: m, day: d };
}

export function parseAnalyticsFiltersFromUrl(url: string):
  | { ok: true; filters: AnalyticsQueryFilters }
  | { ok: false; error: string } {
  const { searchParams } = new URL(url);
  const now = new Date();

  const periodModeRaw = (searchParams.get("periodMode") || "monthly").toLowerCase();
  const validModes: AnalyticsPeriodMode[] = ["monthly", "quarterly", "half_yearly", "annual", "custom"];
  if (!validModes.includes(periodModeRaw as AnalyticsPeriodMode)) {
    return { ok: false, error: "Invalid periodMode parameter" };
  }
  const periodMode = periodModeRaw as AnalyticsPeriodMode;

  const monthStr = searchParams.get("month");
  const yearStr = searchParams.get("year");
  const quarterStr = searchParams.get("quarter");
  const halfStr = searchParams.get("half");

  const month = monthStr ? Number(monthStr) : Number(formatDateIST(now).slice(5,7));
  const year = yearStr ? Number(yearStr) : Number(formatDateIST(now).slice(0,4));
  const quarter = quarterStr ? Number(quarterStr) : Math.ceil(month / 3);
  const half = halfStr ? Number(halfStr) : month <= 6 ? 1 : 2;

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { ok: false, error: "Invalid month parameter (must be 1-12)" };
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return { ok: false, error: "Invalid year parameter" };
  }
  if (!Number.isInteger(quarter) || quarter < 1 || quarter > 4) {
    return { ok: false, error: "Invalid quarter parameter (must be 1-4)" };
  }
  if (!Number.isInteger(half) || (half !== 1 && half !== 2)) {
    return { ok: false, error: "Invalid half parameter (must be 1 or 2)" };
  }

  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  if (periodMode === "custom") {
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    if (!startDate || !endDate || !isoRe.test(startDate) || !isoRe.test(endDate) || !formatDateIST(startDate) || !formatDateIST(endDate)) {
      return { ok: false, error: "Custom period requires valid startDate and endDate (YYYY-MM-DD)" };
    }
    if (startDate > endDate) {
      return { ok: false, error: "startDate cannot be after endDate" };
    }
  }

  const groupByRaw = (searchParams.get("groupBy") || "zone").toLowerCase();
  const validGroups: GeoGroupBy[] = ["state", "part", "zone", "district", "village"];
  const groupBy: GeoGroupBy = validGroups.includes(groupByRaw as GeoGroupBy)
    ? (groupByRaw as GeoGroupBy)
    : "zone";

  const fellowshipRaw = (searchParams.get("fellowship") || "ALL").toUpperCase();
  const fellowship = ["ALL", "YES", "NO", "NOT_EVALUATED"].includes(fellowshipRaw)
    ? (fellowshipRaw as "ALL" | "YES" | "NO" | "NOT_EVALUATED")
    : "ALL";

  return {
    ok: true,
    filters: {
      periodMode,
      month,
      year,
      quarter,
      half,
      startDate,
      endDate,
      state: searchParams.get("state") || undefined,
      part: searchParams.get("part") || undefined,
      zone: searchParams.get("zone") || undefined,
      district: searchParams.get("district") || undefined,
      village: searchParams.get("village") || undefined,
      stateLeaderId: searchParams.get("stateLeaderId") || undefined,
      zonalLeaderId: searchParams.get("zonalLeaderId") || undefined,
      coordinatorId: searchParams.get("coordinatorId") || undefined,
      meetingStatus: searchParams.get("meetingStatus") || undefined,
      verificationStatus: searchParams.get("verificationStatus") || undefined,
      attendanceStatus: searchParams.get("attendanceStatus") || undefined,
      evaluationStatus: searchParams.get("evaluationStatus") || undefined,
      outcome: searchParams.get("outcome") || undefined,
      fellowship,
      groupBy,
    },
  };
}

export function resolvePeriodRanges(filters: AnalyticsQueryFilters) {
  const mode: AnalyticsPeriodMode = filters.periodMode || "monthly";
  const year = filters.year;
  const month = filters.month;
  const quarter = filters.quarter || Math.ceil(month / 3);
  const half = filters.half || (month <= 6 ? 1 : 2);
  const today = getTodayIST();

  let startDateStr = `${year}-${pad2(month)}-01`;
  let endDateStr = `${year}-${pad2(month)}-${pad2(lastDayOfMonth(year, month))}`;
  let label = `${MONTH_NAMES_FULL[month - 1] || ""} ${year}`;

  let prevStartStr = "";
  let prevEndStr = "";
  let prevLabel = "";

  let yoyStartStr = `${year - 1}-${pad2(month)}-01`;
  let yoyEndStr = `${year - 1}-${pad2(month)}-${pad2(lastDayOfMonth(year - 1, month))}`;

  if (mode === "monthly") {
    const pm = month === 1 ? 12 : month - 1;
    const py = month === 1 ? year - 1 : year;
    prevStartStr = `${py}-${pad2(pm)}-01`;
    prevEndStr = `${py}-${pad2(pm)}-${pad2(lastDayOfMonth(py, pm))}`;
    prevLabel = `${MONTH_NAMES_SHORT[pm - 1]} ${py}`;
  } else if (mode === "quarterly") {
    const qStartMonth = (quarter - 1) * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    startDateStr = `${year}-${pad2(qStartMonth)}-01`;
    endDateStr = `${year}-${pad2(qEndMonth)}-${pad2(lastDayOfMonth(year, qEndMonth))}`;
    label = `Q${quarter} ${year}`;

    const pq = quarter === 1 ? 4 : quarter - 1;
    const py = quarter === 1 ? year - 1 : year;
    const pqStart = (pq - 1) * 3 + 1;
    const pqEnd = pqStart + 2;
    prevStartStr = `${py}-${pad2(pqStart)}-01`;
    prevEndStr = `${py}-${pad2(pqEnd)}-${pad2(lastDayOfMonth(py, pqEnd))}`;
    prevLabel = `Q${pq} ${py}`;

    yoyStartStr = `${year - 1}-${pad2(qStartMonth)}-01`;
    yoyEndStr = `${year - 1}-${pad2(qEndMonth)}-${pad2(lastDayOfMonth(year - 1, qEndMonth))}`;
  } else if (mode === "half_yearly") {
    const hStartMonth = half === 1 ? 1 : 7;
    const hEndMonth = half === 1 ? 6 : 12;
    startDateStr = `${year}-${pad2(hStartMonth)}-01`;
    endDateStr = `${year}-${pad2(hEndMonth)}-${pad2(lastDayOfMonth(year, hEndMonth))}`;
    label = `H${half} ${year}`;

    const ph = half === 1 ? 2 : 1;
    const py = half === 1 ? year - 1 : year;
    const phStart = ph === 1 ? 1 : 7;
    const phEnd = ph === 1 ? 6 : 12;
    prevStartStr = `${py}-${pad2(phStart)}-01`;
    prevEndStr = `${py}-${pad2(phEnd)}-${pad2(lastDayOfMonth(py, phEnd))}`;
    prevLabel = `H${ph} ${py}`;

    yoyStartStr = `${year - 1}-${pad2(hStartMonth)}-01`;
    yoyEndStr = `${year - 1}-${pad2(hEndMonth)}-${pad2(lastDayOfMonth(year - 1, hEndMonth))}`;
  } else if (mode === "annual") {
    startDateStr = `${year}-01-01`;
    endDateStr = `${year}-12-31`;
    label = `Full Year ${year}`;

    prevStartStr = `${year - 1}-01-01`;
    prevEndStr = `${year - 1}-12-31`;
    prevLabel = `${year - 1}`;

    yoyStartStr = prevStartStr;
    yoyEndStr = prevEndStr;
  } else if (mode === "custom" && filters.startDate && filters.endDate) {
    startDateStr = filters.startDate;
    endDateStr = filters.endDate;
    label = `${startDateStr} to ${endDateStr}`;

    const sMs = new Date(`${startDateStr}T00:00:00Z`).getTime();
    const eMs = new Date(`${endDateStr}T00:00:00Z`).getTime();
    const spanDays = Math.max(1, Math.round((eMs - sMs) / 86400000) + 1);
    const pEnd = new Date(sMs - 86400000);
    const pStart = new Date(pEnd.getTime() - (spanDays - 1) * 86400000);
    prevStartStr = pStart.toISOString().slice(0, 10);
    prevEndStr = pEnd.toISOString().slice(0, 10);
    prevLabel = `Prev ${spanDays}d`;

    const sParts = startDateStr.split("-").map(Number);
    const eParts = endDateStr.split("-").map(Number);
    yoyStartStr = `${sParts[0] - 1}-${pad2(sParts[1])}-${pad2(sParts[2])}`;
    yoyEndStr = `${eParts[0] - 1}-${pad2(eParts[1])}-${pad2(eParts[2])}`;
  }

  const isIncompleteCurrentPeriod =
    today.dateStr >= startDateStr && today.dateStr <= endDateStr;

  return {
    mode,
    label,
    startDateStr,
    endDateStr,
    prevStartStr,
    prevEndStr,
    prevLabel,
    yoyStartStr,
    yoyEndStr,
    yoyLabel: `${year - 1} Equivalent`,
    isIncompleteCurrentPeriod,
    quarter,
    half,
  };
}

function deriveOperationalStatus(params: {
  meetingStatus?: string | null;
  reportStatus?: string | null;
  vStatus: string;
  aStatus: string;
  eStatus: string;
}): OperationalMeetingStatus {
  const { meetingStatus, reportStatus, vStatus, aStatus, eStatus } = params;
  if (meetingStatus === "CANCELLED") return "CANCELLED";
  if (vStatus === "COMPLETED" && aStatus === "COMPLETED" && eStatus === "COMPLETED") {
    return "FULLY_COMPLETED";
  }
  if (vStatus === "REJECTED" || aStatus === "REJECTED" || eStatus === "REJECTED") {
    return "REJECTED_OR_RETURNED";
  }
  if (
    ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN"].includes(vStatus) ||
    ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN"].includes(aStatus) ||
    ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN"].includes(eStatus)
  ) {
    return "UNDER_REVIEW";
  }
  if (vStatus === "COMPLETED") {
    if (aStatus === "PENDING") return "ATTENDANCE_PENDING";
    if (eStatus === "PENDING") return "EVALUATION_PENDING";
    return "VERIFICATION_APPROVED";
  }
  if (reportStatus === "DRAFT" || vStatus === "PENDING") {
    return meetingStatus === "IN_PROGRESS" ? "VERIFICATION_IN_PROGRESS" : "NOT_STARTED";
  }
  return "ASSIGNED";
}

const STATUS_LABELS: Record<OperationalMeetingStatus, string> = {
  FULLY_COMPLETED: "Fully Completed",
  UNDER_REVIEW: "Under Review",
  ATTENDANCE_PENDING: "Attendance Pending",
  EVALUATION_PENDING: "Evaluation Pending",
  VERIFICATION_APPROVED: "Verification Approved",
  VERIFICATION_IN_PROGRESS: "Verification In Progress",
  REJECTED_OR_RETURNED: "Returned / Rejected",
  NOT_STARTED: "Not Started",
  ASSIGNED: "Assigned",
  CANCELLED: "Cancelled",
};

function computeKpis(records: DetailedMeetingRecord[]): AnalyticsSummaryKpis {
  const totalAssignedMeetings = records.length;
  const completedMeetings = records.filter((r) => r.operationalStatus === "FULLY_COMPLETED").length;
  const verificationApprovedCount = records.filter((r) => r.verificationStatus === "COMPLETED").length;
  const rejectedOrReturnedCount = records.filter((r) => r.operationalStatus === "REJECTED_OR_RETURNED").length;
  const inProgressMeetings = records.filter(
    (r) =>
      r.operationalStatus !== "FULLY_COMPLETED" &&
      r.operationalStatus !== "NOT_STARTED" &&
      r.operationalStatus !== "ASSIGNED" &&
      r.operationalStatus !== "CANCELLED"
  ).length;
  const pendingMeetings = Math.max(0, totalAssignedMeetings - completedMeetings);
  const unlinkedLegacyCount = records.filter((r) => r.isLegacyUnlinked).length;

  const approvedAtt = records.filter((r) => r.isAttendanceApproved);
  const approvedEval = records.filter((r) => r.isEvaluationApproved);
  const eligibleReportedMeetings = records.filter(
    (r) => r.isAttendanceApproved || r.isEvaluationApproved
  ).length;

  const totalMembersAttended = approvedAtt.reduce((s, r) => s + (r.membersAttended ?? 0), 0);
  const totalPastorsAttended = approvedAtt.reduce((s, r) => s + (r.pastorsAttended ?? 0), 0);
  const totalAttendance = totalMembersAttended + totalPastorsAttended;
  const avgAttendance =
    approvedAtt.length > 0 ? Math.round(totalAttendance / approvedAtt.length) : 0;

  const totalWcmFollowers = approvedEval.reduce(
    (s, r) => s + (r.followingWcmMembersCount ?? 0),
    0
  );
  const fellowshipInterestedCount = approvedEval.filter(
    (r) => r.continueFellowship === true
  ).length;
  const fellowshipNotInterestedCount = approvedEval.filter(
    (r) => r.continueFellowship === false
  ).length;
  const fellowshipNotEvaluatedCount = Math.max(
    0,
    totalAssignedMeetings - (fellowshipInterestedCount + fellowshipNotInterestedCount)
  );
  const evaluatedFellowshipTotal = fellowshipInterestedCount + fellowshipNotInterestedCount;
  const fellowshipInterestRate =
    evaluatedFellowshipTotal > 0
      ? Math.round((fellowshipInterestedCount / evaluatedFellowshipTotal) * 100)
      : null;

  return {
    totalAssignedMeetings,
    eligibleReportedMeetings,
    completedMeetings,
    inProgressMeetings,
    pendingMeetings,
    verificationApprovedCount,
    rejectedOrReturnedCount,
    unlinkedLegacyCount,
    approvedAttendanceCount: approvedAtt.length,
    totalMembersAttended,
    totalPastorsAttended,
    totalAttendance,
    avgAttendance,
    approvedEvaluationCount: approvedEval.length,
    totalWcmFollowers,
    fellowshipInterestedCount,
    fellowshipNotInterestedCount,
    fellowshipNotEvaluatedCount,
    fellowshipInterestRate,
  };
}

function makeDelta(current: number, previous: number): GrowthMetricDelta {
  const delta = current - previous;
  const hasBaseline = previous > 0;
  const percentChange = hasBaseline ? Math.round((delta / previous) * 1000) / 10 : null;
  const direction: "up" | "down" | "flat" = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  return { current, previous, delta, percentChange, direction, hasBaseline };
}

function buildGrowthBlock(
  label: string,
  previousLabel: string,
  isIncompleteCurrentPeriod: boolean,
  curr: AnalyticsSummaryKpis,
  prev: AnalyticsSummaryKpis
): GrowthComparisonBlock {
  return {
    label,
    previousLabel,
    isIncompleteCurrentPeriod,
    meetings: makeDelta(curr.totalAssignedMeetings, prev.totalAssignedMeetings),
    completedMeetings: makeDelta(curr.completedMeetings, prev.completedMeetings),
    totalAttendance: makeDelta(curr.totalAttendance, prev.totalAttendance),
    pastorsAttended: makeDelta(curr.totalPastorsAttended, prev.totalPastorsAttended),
    wcmFollowers: makeDelta(curr.totalWcmFollowers, prev.totalWcmFollowers),
    fellowshipInterested: makeDelta(curr.fellowshipInterestedCount, prev.fellowshipInterestedCount),
  };
}

function avgHoursBetween(pairs: Array<[Date | string | null | undefined, Date | string | null | undefined]>): {
  avgHours: number | null;
  sampleSize: number;
} {
  let totalMs = 0;
  let count = 0;
  for (const [start, end] of pairs) {
    if (!start || !end) continue;
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    if (!isNaN(s) && !isNaN(e) && e >= s) {
      totalMs += e - s;
      count++;
    }
  }
  return {
    avgHours: count > 0 ? Math.round((totalMs / count / 3600000) * 10) / 10 : null,
    sampleSize: count,
  };
}

function buildForecast(trend: MonthlyTrendPoint[]): ForecastSummary {
  const activeMonths = trend.filter((t) => t.meetings > 0 || t.attendees > 0);
  if (activeMonths.length < 3) {
    return {
      available: false,
      reason: `Insufficient historical data (${activeMonths.length} active month${
        activeMonths.length === 1 ? "" : "s"
      } recorded; minimum 3 required for statistical forecasting).`,
      methodology: "3-Month Weighted Moving Average",
      assumptions: ["Requires at least 3 distinct active months in the selected year."],
    };
  }

  const recent = activeMonths.slice(-3);
  const weights = [1, 2, 3];
  const wSum = 6;
  const projMeetings = Math.round(
    recent.reduce((acc, m, idx) => acc + m.meetings * weights[idx], 0) / wSum
  );
  const projAttendance = Math.round(
    recent.reduce((acc, m, idx) => acc + m.attendees * weights[idx], 0) / wSum
  );

  const lastMonthNum = recent[recent.length - 1].monthNum;
  const nextMonthNum = lastMonthNum === 12 ? 1 : lastMonthNum + 1;
  const nextMonthLabel = MONTH_NAMES_SHORT[nextMonthNum - 1];

  const mSpread = Math.max(1, Math.round(projMeetings * 0.25));
  const aSpread = Math.max(10, Math.round(projAttendance * 0.25));

  return {
    available: true,
    nextMonthLabel,
    projectedMeetings: projMeetings,
    projectedAttendance: projAttendance,
    meetingRange: [Math.max(0, projMeetings - mSpread), projMeetings + mSpread],
    attendanceRange: [Math.max(0, projAttendance - aSpread), projAttendance + aSpread],
    methodology: "3-Month Weighted Moving Average (±25% operational band)",
    assumptions: [
      `Based on ${recent.map((m) => m.month).join(", ")} approved & scheduled records.`,
      "Assumes stable Coordinator capacity and normal seasonal outreach schedule.",
    ],
  };
}

export async function computeEnterpriseAnalytics(
  authUser: AuthenticatedUser,
  filters: AnalyticsQueryFilters
): Promise<EnterpriseAnalyticsPayload> {
  const role = authUser.role as UserRole;
  const period = resolvePeriodRanges(filters);
  const zonePartMap = await buildZonePartMap();

  // Determine earliest and latest dates needed across current period, prevPeriod, YoY, and full selected year
  const minDateCandidates = [
    `${filters.year}-01-01`,
    `${filters.year - 1}-01-01`,
    period.startDateStr,
    period.prevStartStr,
    period.yoyStartStr,
  ].filter(Boolean);
  const maxDateCandidates = [
    `${filters.year}-12-31`,
    period.endDateStr,
    period.prevEndStr,
    period.yoyEndStr,
  ].filter(Boolean);
  const globalMinDateStr = minDateCandidates.sort()[0];
  const globalMaxDateStr = maxDateCandidates.sort().slice(-1)[0];

  const globalStartDate = new Date(`${globalMinDateStr}T00:00:00+05:30`);
  // Add 1 day buffer for IST midnight conversion
  const globalEndDate = new Date(new Date(`${globalMaxDateStr}T23:59:59+05:30`).getTime() + 86400000);

  // Role-based DB scoping for Meeting
  let meetingRoleWhere: any = { status: { not: "CANCELLED" } };
  if (role === "COORDINATOR") {
    meetingRoleWhere = {
      status: { not: "CANCELLED" },
      OR: [
        { currentAssigneeId: authUser.id },
        { originalLeaderId: authUser.id },
        { meetingReport: { leaderId: authUser.id } },
      ],
    };
  } else if (role === "ZONE_LEADER") {
    if (!authUser.zone && !authUser.zoneId) {
      meetingRoleWhere = { id: "__none__" };
    } else {
      meetingRoleWhere = {
        status: { not: "CANCELLED" },
        OR: [
          { currentAssigneeId: authUser.id },
          { originalLeaderId: authUser.id },
          ...(authUser.zoneId
            ? [{ currentAssignee: { zoneId: authUser.zoneId } }, { meetingReport: { leader: { zoneId: authUser.zoneId } } }]
            : [{ currentAssignee: { zone: authUser.zone } }, { meetingReport: { leader: { zone: authUser.zone } } }]),
        ],
      };
    }
  } else if (role === "STATE_LEADER") {
    if (!authUser.state && !authUser.stateId) {
      meetingRoleWhere = { id: "__none__" };
    } else {
      meetingRoleWhere = {
        status: { not: "CANCELLED" },
        OR: [
          ...(authUser.state ? [{ state: { equals: authUser.state, mode: "insensitive" } }] : []),
          ...(authUser.stateId
            ? [{ currentAssignee: { stateId: authUser.stateId } }, { meetingReport: { leader: { stateId: authUser.stateId } } }]
            : []),
        ],
      };
    }
  }

  const [dbMeetings, legacyReports, orgUsers] = await Promise.all([
    (prisma as any).meeting.findMany({
      where: {
        ...meetingRoleWhere,
        meetingDate: { gte: globalStartDate, lte: globalEndDate },
      },
      select: {
        id: true,
        referenceId: true,
        meetingDate: true,
        organizerName: true,
        organizerPhone: true,
        state: true,
        district: true,
        villagePlace: true,
        status: true,
        createdAt: true,
        currentAssignee: {
          select: {
            id: true,
            username: true,
            name: true,
            role: true,
            state: true,
            part: true,
            zone: true,
            stateId: true,
            zoneId: true,
            districtId: true,
            parentZonalLeaderId: true,
          },
        },
        meetingReport: {
          select: {
            id: true,
            reportId: true,
            title: true,
            status: true,
            submittedAt: true,
            createdAt: true,
            leaderId: true,
            leader: {
              select: {
                id: true,
                username: true,
                name: true,
                role: true,
                state: true,
                part: true,
                zone: true,
                stateId: true,
                zoneId: true,
                districtId: true,
                parentZonalLeaderId: true,
              },
            },
            verificationSheet: {
              select: {
                id: true,
                status: true,
                convenerName: true,
                churchMinistryName: true,
                contactNumber: true,
                meetingDates: true,
                numberOfDays: true,
                state: true,
                zone: true,
                district: true,
                part: true,
                stateDistrictCity: true,
                submittedAt: true,
                approvedAt: true,
              },
            },
            attendanceRecord: {
              select: {
                id: true,
                status: true,
                date: true,
                location: true,
                fieldExecuter: true,
                coordinator: true,
                membersAttended: true,
                pastorsAttended: true,
                remarks: true,
                submittedAt: true,
                approvedAt: true,
              },
            },
            afterMeetingReport: {
              select: {
                id: true,
                status: true,
                overallMeetingOutcome: true,
                congregationResponse: true,
                continueFellowship: true,
                followingWcmMembersCount: true,
                localChurchInfluence: true,
                networkOfPastors: true,
                futureOpportunities: true,
                strengthsObserved: true,
                challengesObserved: true,
                opportunityForWcm: true,
                coordinatorName: true,
                designation: true,
                submissionDate: true,
                submittedAt: true,
                approvedAt: true,
              },
            },
          },
        },
      },
      orderBy: { meetingDate: "desc" },
    }),
    // Historical unlinked reports without parent Meeting
    (prisma as any).meetingReport.findMany({
      where: {
        meetingAssignment: null,
        status: { not: "DRAFT" },
        ...(role === "COORDINATOR"
          ? { leaderId: authUser.id }
          : role === "ZONE_LEADER"
          ? authUser.zoneId
            ? { leader: { zoneId: authUser.zoneId } }
            : { leader: { zone: authUser.zone || "__none__" } }
          : role === "STATE_LEADER"
          ? authUser.stateId
            ? { leader: { stateId: authUser.stateId } }
            : { leader: { state: authUser.state || "__none__" } }
          : {}),
      },
      select: {
        id: true,
        reportId: true,
        title: true,
        status: true,
        submittedAt: true,
        createdAt: true,
        leaderId: true,
        leader: {
          select: {
            id: true,
            username: true,
            name: true,
            role: true,
            state: true,
            part: true,
            zone: true,
            stateId: true,
            zoneId: true,
            districtId: true,
            parentZonalLeaderId: true,
          },
        },
        verificationSheet: {
          select: {
            id: true,
            status: true,
            convenerName: true,
            churchMinistryName: true,
            contactNumber: true,
            meetingDates: true,
            numberOfDays: true,
            state: true,
            zone: true,
            district: true,
            part: true,
            stateDistrictCity: true,
            submittedAt: true,
            approvedAt: true,
          },
        },
        attendanceRecord: {
          select: {
            id: true,
            status: true,
            date: true,
            location: true,
            fieldExecuter: true,
            coordinator: true,
            membersAttended: true,
            pastorsAttended: true,
            remarks: true,
            submittedAt: true,
            approvedAt: true,
          },
        },
        afterMeetingReport: {
          select: {
            id: true,
            status: true,
            overallMeetingOutcome: true,
            congregationResponse: true,
            continueFellowship: true,
            followingWcmMembersCount: true,
            localChurchInfluence: true,
            networkOfPastors: true,
            futureOpportunities: true,
            strengthsObserved: true,
            challengesObserved: true,
            opportunityForWcm: true,
            coordinatorName: true,
            designation: true,
            submissionDate: true,
            submittedAt: true,
            approvedAt: true,
          },
        },
      },
    }),
    // Authorized leader directory for leader analytics & filter dropdowns
    (prisma as any).user.findMany({
      where: {
        isActive: true,
        role: { in: ["STATE_LEADER", "ZONE_LEADER", "COORDINATOR"] },
        ...(role === "COORDINATOR"
          ? { id: authUser.id }
          : role === "ZONE_LEADER"
          ? authUser.zoneId
            ? { OR: [{ id: authUser.id }, { zoneId: authUser.zoneId }] }
            : { OR: [{ id: authUser.id }, { zone: authUser.zone || "__none__" }] }
          : role === "STATE_LEADER"
          ? { state: { equals: authUser.state || "__none__", mode: "insensitive" } }
          : {}),
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        state: true,
        part: true,
        zone: true,
        district: true,
        stateId: true,
        zoneId: true,
        districtId: true,
        parentZonalLeaderId: true,
      },
    }),
  ]);

  // Deduplicate strictly by official Meeting.id (or MeetingReport.id for unlinked legacy)
  const seenKeys = new Set<string>();
  const normalizedRows: Array<{
    record: DetailedMeetingRecord;
    createdAt: Date;
    sheetId?: string;
    vSub: Date | null;
    vApp: Date | null;
    aSub: Date | null;
    aApp: Date | null;
    eSub: Date | null;
    eApp: Date | null;
    parentZonalLeaderId: string | null;
  }> = [];

  const processEntry = (m: any | null, rep: any | null, isLegacyUnlinked: boolean) => {
    const dedupeKey = m ? `MTG:${m.id}` : `REP:${rep.id}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    const vSheet = rep?.verificationSheet || null;
    const aRec = rep?.attendanceRecord || null;
    const eRep = rep?.afterMeetingReport || null;

    // Authoritative scheduled date (IST)
    const rawDateSource =
      m?.meetingDate ||
      aRec?.date ||
      eRep?.submissionDate ||
      rep?.submittedAt ||
      rep?.createdAt ||
      m?.createdAt;
    const parsedIST = parseAuthoritativeDateIST(rawDateSource);
    const istDateStr = parsedIST?.dateStr || formatDateIST(new Date()) || "2026-01-01";
    const [istYear, istMonth] = istDateStr.split("-").map(Number);

    const fakeReportForCoord = {
      leaderId: rep?.leaderId || m?.currentAssignee?.id || "",
      leader: rep?.leader || m?.currentAssignee || null,
      meetingAssignment: m || null,
    };
    const coord = resolveAuthoritativeCoordinator(fakeReportForCoord);
    const geo = resolveAuthoritativeGeography({
      meeting: m,
      leader: coord,
      sheet: vSheet,
      zonePartMap,
    });

    const vStatus = vSheet?.status || "PENDING";
    const aStatus = aRec?.status || "PENDING";
    const eStatus = eRep?.status || "PENDING";
    const isAttendanceApproved = aStatus === "COMPLETED";
    const isEvaluationApproved = eStatus === "COMPLETED";

    const operationalStatus = deriveOperationalStatus({
      meetingStatus: m?.status,
      reportStatus: rep?.status,
      vStatus,
      aStatus,
      eStatus,
    });

    const membersAttended = isAttendanceApproved ? Number(aRec?.membersAttended ?? 0) : null;
    const pastorsAttended = isAttendanceApproved ? Number(aRec?.pastorsAttended ?? 0) : null;
    const totalAttended =
      isAttendanceApproved && membersAttended !== null && pastorsAttended !== null
        ? membersAttended + pastorsAttended
        : null;

    const followingWcmMembersCount = isEvaluationApproved
      ? Number(eRep?.followingWcmMembersCount ?? 0)
      : null;

    const churchTitle = resolveMeetingDisplayTitle({
      churchMinistryName: vSheet?.churchMinistryName,
      convenerName: vSheet?.convenerName,
      organizerName: m?.organizerName,
      title: rep?.title,
      referenceId: m?.referenceId,
      reportId: rep?.reportId,
    });

    const record: DetailedMeetingRecord = {
      id: rep?.id || m?.id,
      reportId: rep?.reportId || m?.referenceId || "N/A",
      meetingId: m?.id || null,
      meetingReferenceId: m?.referenceId || null,
      title: churchTitle,
      churchMinistryName: (vSheet?.churchMinistryName || "").trim() || churchTitle,
      convenerName: vSheet?.convenerName || m?.organizerName || "N/A",
      contactNumber: vSheet?.contactNumber || m?.organizerPhone || "N/A",
      meetingDates: vSheet?.meetingDates || istDateStr,
      numberOfDays: Number(vSheet?.numberOfDays || 1),
      date: parsedIST?.date ? parsedIST.date.toISOString() : new Date(`${istDateStr}T00:00:00+05:30`).toISOString(),
      istDateStr,
      year: istYear,
      month: istMonth,
      location: aRec?.location || geo.fullLocationLabel,
      state: geo.state,
      part: geo.part || "",
      zone: geo.zone || "",
      district: geo.district || "",
      village: geo.village || "",
      areaLabel: geo.areaLabel,
      fieldExecuter: aRec?.fieldExecuter || "N/A",
      coordinator: coord.name,
      coordinatorName: coord.name,
      coordinatorId: coord.id || "",
      membersAttended,
      pastorsAttended,
      totalAttended,
      remarks: aRec?.remarks || "",
      overallMeetingOutcome: isEvaluationApproved ? eRep?.overallMeetingOutcome || "N/A" : "Pending Approval",
      congregationResponse: isEvaluationApproved ? eRep?.congregationResponse || "N/A" : "Pending Approval",
      continueFellowship: isEvaluationApproved ? eRep?.continueFellowship ?? null : null,
      followingWcmMembersCount,
      localChurchInfluence: isEvaluationApproved ? eRep?.localChurchInfluence || "" : "",
      networkOfPastors: isEvaluationApproved ? eRep?.networkOfPastors || "" : "",
      futureOpportunities: isEvaluationApproved && Array.isArray(eRep?.futureOpportunities) ? eRep.futureOpportunities : [],
      strengthsObserved: isEvaluationApproved ? eRep?.strengthsObserved || "" : "",
      challengesObserved: isEvaluationApproved ? eRep?.challengesObserved || "" : "",
      opportunityForWcm: isEvaluationApproved ? eRep?.opportunityForWcm || "" : "",
      evalCoordinatorName: eRep?.coordinatorName || coord.name,
      designation: eRep?.designation || "Coordinator",
      signature: "",
      verificationStatus: vStatus,
      attendanceStatus: aStatus,
      evaluationStatus: eStatus,
      operationalStatus,
      reportStatus: rep?.status || m?.status || "DRAFT",
      isAttendanceApproved,
      isEvaluationApproved,
      isLegacyUnlinked,
    };

    normalizedRows.push({
      record,
      createdAt: m?.createdAt || rep?.createdAt,
      sheetId: vSheet?.id,
      vSub: vSheet?.submittedAt || null,
      vApp: vSheet?.approvedAt || null,
      aSub: aRec?.submittedAt || null,
      aApp: aRec?.approvedAt || null,
      eSub: eRep?.submittedAt || null,
      eApp: eRep?.approvedAt || null,
      parentZonalLeaderId: rep?.leader?.parentZonalLeaderId || m?.currentAssignee?.parentZonalLeaderId || null,
    });
  };

  for (const m of dbMeetings) {
    processEntry(m, m.meetingReport || null, false);
  }
  for (const rep of legacyReports) {
    processEntry(null, rep, true);
  }

  // Build Filter Options from all authorized records & orgUsers
  const statesSet = new Set<string>();
  const partsSet = new Set<string>();
  const zonesSet = new Set<string>();
  const districtsSet = new Set<string>();
  const villagesSet = new Set<string>();
  const outcomesSet = new Set<string>();

  for (const row of normalizedRows) {
    const r = row.record;
    if (r.state && r.state !== "Location Not Assigned") statesSet.add(r.state);
    if (r.part) partsSet.add(r.part);
    if (r.zone) zonesSet.add(r.zone);
    if (r.district) districtsSet.add(r.district);
    if (r.village) villagesSet.add(r.village);
    if (r.isEvaluationApproved && r.overallMeetingOutcome && r.overallMeetingOutcome !== "N/A") {
      outcomesSet.add(r.overallMeetingOutcome);
    }
  }

  const filterOptions: AnalyticsFilterOptions = {
    states: Array.from(statesSet).sort(),
    parts: Array.from(partsSet).sort(),
    zones: Array.from(zonesSet).sort(),
    districts: Array.from(districtsSet).sort(),
    villages: Array.from(villagesSet).sort(),
    coordinators: orgUsers
      .filter((u: any) => u.role === "COORDINATOR")
      .map((u: any) => ({ id: u.id, name: u.name || u.username, zone: u.zone, state: u.state })),
    zonalLeaders: orgUsers
      .filter((u: any) => u.role === "ZONE_LEADER")
      .map((u: any) => ({ id: u.id, name: u.name || u.username, zone: u.zone, state: u.state })),
    stateLeaders: orgUsers
      .filter((u: any) => u.role === "STATE_LEADER")
      .map((u: any) => ({ id: u.id, name: u.name || u.username, state: u.state })),
    outcomes: Array.from(outcomesSet).sort(),
  };

  // Apply non-date dimensional filters
  const applyDimensionFilters = (row: (typeof normalizedRows)[number]) => {
    const r = row.record;
    if (filters.state && r.state.toLowerCase() !== filters.state.toLowerCase()) return false;
    if (filters.part && r.part.toLowerCase() !== filters.part.toLowerCase()) return false;
    if (filters.zone && r.zone.toLowerCase() !== filters.zone.toLowerCase()) return false;
    if (filters.district && r.district.toLowerCase() !== filters.district.toLowerCase()) return false;
    if (filters.village && r.village.toLowerCase() !== filters.village.toLowerCase()) return false;
    if (filters.coordinatorId && r.coordinatorId !== filters.coordinatorId) return false;
    if (filters.zonalLeaderId) {
      const zl = orgUsers.find((u: any) => u.id === filters.zonalLeaderId);
      const matchesParent = row.parentZonalLeaderId === filters.zonalLeaderId;
      const matchesZone = zl?.zone && r.zone.toLowerCase() === zl.zone.toLowerCase() && r.state.toLowerCase() === (zl.state || "").toLowerCase();
      if (!matchesParent && !matchesZone) return false;
    }
    if (filters.stateLeaderId) {
      const sl = orgUsers.find((u: any) => u.id === filters.stateLeaderId);
      if (!sl?.state || r.state.toLowerCase() !== sl.state.toLowerCase()) return false;
    }
    if (filters.meetingStatus && filters.meetingStatus !== "ALL" && r.operationalStatus !== filters.meetingStatus) return false;
    if (filters.verificationStatus && filters.verificationStatus !== "ALL" && r.verificationStatus !== filters.verificationStatus) return false;
    if (filters.attendanceStatus && filters.attendanceStatus !== "ALL" && r.attendanceStatus !== filters.attendanceStatus) return false;
    if (filters.evaluationStatus && filters.evaluationStatus !== "ALL" && r.evaluationStatus !== filters.evaluationStatus) return false;
    if (filters.outcome && filters.outcome !== "ALL" && r.overallMeetingOutcome !== filters.outcome) return false;
    if (filters.fellowship && filters.fellowship !== "ALL") {
      if (filters.fellowship === "YES" && r.continueFellowship !== true) return false;
      if (filters.fellowship === "NO" && r.continueFellowship !== false) return false;
      if (filters.fellowship === "NOT_EVALUATED" && r.continueFellowship !== null) return false;
    }
    return true;
  };

  const dimensionFiltered = normalizedRows.filter(applyDimensionFilters);

  const inRange = (r: DetailedMeetingRecord, start: string, end: string) =>
    r.istDateStr >= start && r.istDateStr <= end;

  const periodRows = dimensionFiltered.filter((x) => inRange(x.record, period.startDateStr, period.endDateStr));
  const periodRecords = periodRows.map((x) => x.record);
  const prevRecords = dimensionFiltered
    .filter((x) => inRange(x.record, period.prevStartStr, period.prevEndStr))
    .map((x) => x.record);
  const yoyRecords = dimensionFiltered
    .filter((x) => inRange(x.record, period.yoyStartStr, period.yoyEndStr))
    .map((x) => x.record);
  const yearRecords = dimensionFiltered
    .filter((x) => x.record.year === filters.year)
    .map((x) => x.record);

  const kpis = computeKpis(periodRecords);
  const prevKpis = computeKpis(prevRecords);
  const yoyKpis = computeKpis(yoyRecords);

  const growth = {
    previousPeriod: buildGrowthBlock(
      `${period.label} vs ${period.prevLabel}`,
      period.prevLabel,
      period.isIncompleteCurrentPeriod,
      kpis,
      prevKpis
    ),
    yearOverYear: buildGrowthBlock(
      `${period.label} vs ${period.yoyLabel}`,
      period.yoyLabel,
      period.isIncompleteCurrentPeriod,
      kpis,
      yoyKpis
    ),
  };

  // 12-Month Trend (selected year)
  const barChartData: MonthlyTrendPoint[] = MONTH_NAMES_SHORT.map((name, idx) => {
    const mNum = idx + 1;
    const mRecs = yearRecords.filter((r) => r.month === mNum);
    const mKpi = computeKpis(mRecs);
    return {
      month: name,
      monthNum: mNum,
      meetings: mKpi.totalAssignedMeetings,
      completedMeetings: mKpi.completedMeetings,
      members: mKpi.totalMembersAttended,
      pastors: mKpi.totalPastorsAttended,
      attendees: mKpi.totalAttendance,
      followers: mKpi.totalWcmFollowers,
      fellowshipInterested: mKpi.fellowshipInterestedCount,
    };
  });

  // Status Breakdown
  const statusCounts = new Map<OperationalMeetingStatus, number>();
  for (const r of periodRecords) {
    statusCounts.set(r.operationalStatus, (statusCounts.get(r.operationalStatus) || 0) + 1);
  }
  const statusBreakdown: StatusDistributionItem[] = Array.from(statusCounts.entries())
    .map(([status, count]) => ({
      status,
      label: STATUS_LABELS[status] || status,
      count,
      percentage: periodRecords.length > 0 ? Math.round((count / periodRecords.length) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Geographic Coverage (disambiguated by full hierarchy key)
  const groupBy: GeoGroupBy = filters.groupBy || "zone";
  const geoMap = new Map<string, GeographicCoverageItem>();
  for (const r of periodRecords) {
    let key = "";
    let name = "";
    if (groupBy === "state") {
      name = r.state || "Unassigned";
      key = name.toLowerCase();
    } else if (groupBy === "part") {
      name = r.part || "Unassigned Region";
      key = `${r.state.toLowerCase()}::${name.toLowerCase()}`;
    } else if (groupBy === "zone") {
      name = r.part && r.zone ? `${r.part} — ${r.zone}` : r.zone || r.part || "Unassigned Zone";
      key = `${r.state.toLowerCase()}::${(r.part || "").toLowerCase()}::${(r.zone || "").toLowerCase()}`;
    } else if (groupBy === "district") {
      name = r.district || "Unassigned District";
      key = `${r.state.toLowerCase()}::${(r.zone || "").toLowerCase()}::${name.toLowerCase()}`;
    } else {
      name = r.village || r.district || "Unassigned Village";
      key = `${r.state.toLowerCase()}::${(r.district || "").toLowerCase()}::${name.toLowerCase()}`;
    }

    const existing = geoMap.get(key) || {
      key,
      name,
      state: r.state,
      part: r.part || null,
      zone: r.zone || null,
      district: r.district || null,
      village: r.village || null,
      count: 0,
      completedCount: 0,
      attendance: 0,
      pastors: 0,
      followers: 0,
      fellowshipInterested: 0,
      pendingWorkload: 0,
      percentage: 0,
    };
    existing.count += 1;
    if (r.operationalStatus === "FULLY_COMPLETED") existing.completedCount += 1;
    else existing.pendingWorkload += 1;
    existing.attendance += r.totalAttended ?? 0;
    existing.pastors += r.pastorsAttended ?? 0;
    existing.followers += r.followingWcmMembersCount ?? 0;
    if (r.continueFellowship === true) existing.fellowshipInterested += 1;
    geoMap.set(key, existing);
  }
  const geographicCoverage = Array.from(geoMap.values())
    .map((g) => ({
      ...g,
      percentage: periodRecords.length > 0 ? Math.round((g.count / periodRecords.length) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const pieChartData = geographicCoverage.map((g) => ({
    name: g.name,
    count: g.count,
    percentage: Math.round(g.percentage),
  }));

  // Leader Analytics
  const buildLeaderList = (targetRole: UserRole): LeaderAnalyticsItem[] => {
    return orgUsers
      .filter((u: any) => u.role === targetRole)
      .map((u: any) => {
        const matched = periodRows.filter((row) => {
          const r = row.record;
          if (targetRole === "COORDINATOR") return r.coordinatorId === u.id;
          if (targetRole === "ZONE_LEADER") {
            return (
              row.parentZonalLeaderId === u.id ||
              (u.zone && r.zone.toLowerCase() === u.zone.toLowerCase() && r.state.toLowerCase() === (u.state || "").toLowerCase())
            );
          }
          return u.state && r.state.toLowerCase() === u.state.toLowerCase();
        });
        const recs = matched.map((x) => x.record);
        const lKpi = computeKpis(recs);
        const pendingReviews = recs.filter((r) =>
          targetRole === "ZONE_LEADER"
            ? r.verificationStatus === "SUBMITTED" || r.attendanceStatus === "SUBMITTED" || r.evaluationStatus === "SUBMITTED"
            : targetRole === "STATE_LEADER"
            ? r.verificationStatus === "FORWARDED_TO_STATE" || r.attendanceStatus === "FORWARDED_TO_STATE" || r.evaluationStatus === "FORWARDED_TO_STATE"
            : false
        ).length;

        const subordinateCoords = new Set(
          orgUsers
            .filter(
              (c: any) =>
                c.role === "COORDINATOR" &&
                (targetRole === "STATE_LEADER"
                  ? c.state?.toLowerCase() === u.state?.toLowerCase()
                  : c.parentZonalLeaderId === u.id || (u.zone && c.zone?.toLowerCase() === u.zone.toLowerCase()))
            )
            .map((c: any) => c.id)
        );

        const zonesSetForLeader = new Set(
          orgUsers
            .filter((c: any) => c.state?.toLowerCase() === u.state?.toLowerCase() && c.zone)
            .map((c: any) => c.zone)
        );
        const districtsSetForLeader = new Set(recs.map((r) => r.district).filter(Boolean));

        return {
          id: u.id,
          name: u.name || u.username,
          username: u.username,
          role: targetRole,
          state: u.state || "Unassigned",
          part: u.part || null,
          zone: u.zone || null,
          district: u.district || null,
          assignedZones: targetRole === "STATE_LEADER" ? zonesSetForLeader.size : u.zone ? 1 : 0,
          assignedDistricts: districtsSetForLeader.size,
          coordinatorNetworkSize: targetRole === "COORDINATOR" ? 1 : subordinateCoords.size,
          assignedMeetings: lKpi.totalAssignedMeetings,
          completedMeetings: lKpi.completedMeetings,
          pendingMeetings: lKpi.pendingMeetings,
          totalAttendance: lKpi.totalAttendance,
          followers: lKpi.totalWcmFollowers,
          pendingReviews,
          returnedForms: lKpi.rejectedOrReturnedCount,
          completionRate:
            lKpi.totalAssignedMeetings > 0
              ? Math.round((lKpi.completedMeetings / lKpi.totalAssignedMeetings) * 100)
              : 0,
        };
      })
      .sort((a: LeaderAnalyticsItem, b: LeaderAnalyticsItem) => b.assignedMeetings - a.assignedMeetings);
  };

  // Ministry Impact Analytics (ONLY approved Evaluation records)
  const approvedEvalRecs = periodRecords.filter((r) => r.isEvaluationApproved);
  const outcomeCounts = new Map<string, number>();
  const responseCounts = new Map<string, number>();
  const oppCounts = new Map<string, number>();

  for (const r of approvedEvalRecs) {
    if (r.overallMeetingOutcome && r.overallMeetingOutcome !== "N/A") {
      outcomeCounts.set(r.overallMeetingOutcome, (outcomeCounts.get(r.overallMeetingOutcome) || 0) + 1);
    }
    if (r.congregationResponse && r.congregationResponse !== "N/A") {
      responseCounts.set(r.congregationResponse, (responseCounts.get(r.congregationResponse) || 0) + 1);
    }
    for (const op of r.futureOpportunities) {
      oppCounts.set(op, (oppCounts.get(op) || 0) + 1);
    }
  }

  const impact: MinistryImpactAnalytics = {
    fellowship: {
      interested: kpis.fellowshipInterestedCount,
      notInterested: kpis.fellowshipNotInterestedCount,
      notEvaluated: kpis.fellowshipNotEvaluatedCount,
      interestRateAmongEvaluated: kpis.fellowshipInterestRate,
    },
    outcomes: Array.from(outcomeCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: approvedEvalRecs.length > 0 ? Math.round((count / approvedEvalRecs.length) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.count - a.count),
    congregationResponses: Array.from(responseCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: approvedEvalRecs.length > 0 ? Math.round((count / approvedEvalRecs.length) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.count - a.count),
    futureOpportunities: Array.from(oppCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    qualitativeEntries: approvedEvalRecs.map((r) => ({
      meetingId: r.id,
      meetingReferenceId: r.meetingReferenceId || r.reportId,
      churchMinistryName: r.churchMinistryName,
      date: r.istDateStr,
      coordinatorName: r.coordinatorName,
      localChurchInfluence: r.localChurchInfluence,
      networkOfPastors: r.networkOfPastors,
      congregationResponse: r.congregationResponse,
      strengthsObserved: r.strengthsObserved,
      challengesObserved: r.challengesObserved,
      opportunityForWcm: r.opportunityForWcm,
    })),
  };

  // Operational Pipeline
  const makePipeline = (
    formType: "VERIFICATION" | "ATTENDANCE" | "EVALUATION",
    label: string,
    getter: (r: DetailedMeetingRecord) => string
  ): FormPipelineCounts => {
    const c = { pending: 0, submitted: 0, forwardedToState: 0, forwardedToAdmin: 0, completed: 0, rejected: 0 };
    for (const r of periodRecords) {
      const s = getter(r);
      if (s === "COMPLETED") c.completed++;
      else if (s === "SUBMITTED") c.submitted++;
      else if (s === "FORWARDED_TO_STATE") c.forwardedToState++;
      else if (s === "FORWARDED_TO_ADMIN") c.forwardedToAdmin++;
      else if (s === "REJECTED") c.rejected++;
      else c.pending++;
    }
    return { formType, label, ...c };
  };

  const pipeline: FormPipelineCounts[] = [
    makePipeline("VERIFICATION", "1. Verification", (r) => r.verificationStatus),
    makePipeline("ATTENDANCE", "2. Attendance", (r) => r.attendanceStatus),
    makePipeline("EVALUATION", "3. Evaluation", (r) => r.evaluationStatus),
  ];

  // Processing Times from authoritative timestamps
  const assignToVerifSub = avgHoursBetween(periodRows.map((x) => [x.createdAt, x.vSub]));
  const verifSubToApp = avgHoursBetween(periodRows.map((x) => [x.vSub, x.vApp]));
  const attSubToApp = avgHoursBetween(periodRows.map((x) => [x.aSub, x.aApp]));
  const evalSubToApp = avgHoursBetween(periodRows.map((x) => [x.eSub, x.eApp]));

  const processingTimes: ProcessingTimeMetric[] = [
    {
      stage: "Assignment → Verification Submit",
      avgHours: assignToVerifSub.avgHours,
      sampleSize: assignToVerifSub.sampleSize,
      note: assignToVerifSub.sampleSize > 0 ? `Based on ${assignToVerifSub.sampleSize} submitted sheets` : "No submitted timestamps in period",
    },
    {
      stage: "Verification Submit → Final Approval",
      avgHours: verifSubToApp.avgHours,
      sampleSize: verifSubToApp.sampleSize,
      note: verifSubToApp.sampleSize > 0 ? `Based on ${verifSubToApp.sampleSize} approved sheets` : "No approved sheets in period",
    },
    {
      stage: "Attendance Submit → Final Approval",
      avgHours: attSubToApp.avgHours,
      sampleSize: attSubToApp.sampleSize,
      note: attSubToApp.sampleSize > 0 ? `Based on ${attSubToApp.sampleSize} approved records` : "No approved attendance in period",
    },
    {
      stage: "Evaluation Submit → Final Approval",
      avgHours: evalSubToApp.avgHours,
      sampleSize: evalSubToApp.sampleSize,
      note: evalSubToApp.sampleSize > 0 ? `Based on ${evalSubToApp.sampleSize} approved reports` : "No approved evaluations in period",
    },
  ];

  // Calling Center Analytics (Admin only — read-only)
  let callingCenter: CallingCenterAnalytics = {
    authorized: false,
    totalAttempts: 0,
    uniqueContacts: 0,
    answeredCalls: 0,
    missedCalls: 0,
    pendingInitialCalls: 0,
    retryEligibleCalls: 0,
    lockedAnsweredCalls: 0,
    avgDurationSeconds: null,
    scheduledFollowUps: 0,
  };

  if (role === "ADMIN") {
    const sheets = periodRows.flatMap(row => row.sheetId ? [row.sheetId] : []);
    const [callAttempts, lockedSheetsCount] = await Promise.all([
      (prisma as any).callAttempt.findMany({
        where: { verificationSheetId:{in:sheets}, createdAt: { gte: new Date(period.startDateStr+"T00:00:00+05:30"), lte: new Date(period.endDateStr+"T23:59:59.999+05:30") } },
        select: {
          id: true,
          verificationSheetId: true,
          status: true,
          duration: true,
          metadata: true,
        },
      }),
      (prisma as any).verificationSheet.count({
        where: { id:{in:sheets}, status: "COMPLETED", isCallLocked: true },
      }),
    ]);

    const answered = callAttempts.filter((c: any) => c.status === "COMPLETED");
    const missed = callAttempts.filter((c: any) => ["MISSED", "NO_ANSWER", "FAILED", "BUSY"].includes(c.status));
    const durations = answered.map((c: any) => Number(c.duration)).filter((d: number) => Number.isFinite(d) && d > 0);
    const uniqueSheets = new Set(callAttempts.map((c: any) => c.verificationSheetId));

    callingCenter = {
      authorized: true,
      totalAttempts: callAttempts.length,
      uniqueContacts: uniqueSheets.size,
      answeredCalls: answered.length,
      missedCalls: missed.length,
      pendingInitialCalls: Math.max(0, kpis.verificationApprovedCount - uniqueSheets.size),
      retryEligibleCalls: Math.max(0, uniqueSheets.size - lockedSheetsCount),
      lockedAnsweredCalls: lockedSheetsCount,
      avgDurationSeconds: durations.length > 0 ? Math.round(durations.reduce((a: number, b: number) => a + b, 0) / durations.length) : null,
      scheduledFollowUps: callAttempts.filter((c: any) => Boolean(c.metadata?.followUpScheduled)).length,
    };
  }

  // Smart Insights (100% deterministic from real numbers)
  const insights: SmartInsightItem[] = [];
  if (growth.previousPeriod.totalAttendance.hasBaseline) {
    const g = growth.previousPeriod.totalAttendance;
    insights.push({
      id: "att-trend",
      severity: g.direction === "up" ? "positive" : g.direction === "down" ? "warning" : "info",
      title: `Approved Attendance ${g.direction === "up" ? "Increased" : g.direction === "down" ? "Decreased" : "Unchanged"}`,
      detail: `${g.current.toLocaleString()} attendees vs ${g.previous.toLocaleString()} in ${period.prevLabel}.`,
      metricValue: `${g.percentChange !== null ? `${g.percentChange > 0 ? "+" : ""}${g.percentChange}%` : "0%"}`,
    });
  }
  if (geographicCoverage.length > 0) {
    const topGeo = geographicCoverage[0];
    insights.push({
      id: "top-geo",
      severity: "info",
      title: `Highest Meeting Share: ${topGeo.name}`,
      detail: `${topGeo.count} of ${kpis.totalAssignedMeetings} scheduled Meetings (${topGeo.percentage}%).`,
      metricValue: `${topGeo.percentage}%`,
    });
  }
  const pendingReviewStages = [
    { name: "Zonal Review", count: pipeline.reduce((s, p) => s + p.submitted, 0) },
    { name: "State Review", count: pipeline.reduce((s, p) => s + p.forwardedToState, 0) },
    { name: "Admin Approval", count: pipeline.reduce((s, p) => s + p.forwardedToAdmin, 0) },
  ].sort((a, b) => b.count - a.count);
  if (pendingReviewStages[0].count > 0) {
    insights.push({
      id: "bottleneck",
      severity: "warning",
      title: `Pending Review Queue: ${pendingReviewStages[0].name}`,
      detail: `${pendingReviewStages[0].count} form(s) currently awaiting action at this stage.`,
      metricValue: String(pendingReviewStages[0].count),
    });
  }
  if (kpis.fellowshipInterestRate !== null) {
    insights.push({
      id: "fellowship-rate",
      severity: kpis.fellowshipInterestRate >= 60 ? "positive" : "info",
      title: "Fellowship Continuation Rate",
      detail: `${kpis.fellowshipInterestedCount} of ${kpis.fellowshipInterestedCount + kpis.fellowshipNotInterestedCount} evaluated Meetings expressed interest in continuing fellowship.`,
      metricValue: `${kpis.fellowshipInterestRate}%`,
    });
  }

  // Anomaly Indicators
  const anomalies: AnomalyIndicatorItem[] = [];
  const missingAtt = periodRecords.filter((r) => r.verificationStatus === "COMPLETED" && !r.isAttendanceApproved);
  if (missingAtt.length > 0) {
    anomalies.push({
      id: "missing-att",
      type: "MISSING_ATTENDANCE",
      title: "Verification Approved Without Approved Attendance",
      detail: `${missingAtt.length} Meeting(s) have approved Verification but Attendance is not yet approved.`,
      count: missingAtt.length,
      affectedMeetingIds: missingAtt.map((r) => r.id),
    });
  }
  const missingEval = periodRecords.filter((r) => r.isAttendanceApproved && !r.isEvaluationApproved);
  if (missingEval.length > 0) {
    anomalies.push({
      id: "missing-eval",
      type: "MISSING_EVALUATION",
      title: "Attendance Approved Without Approved Evaluation",
      detail: `${missingEval.length} Meeting(s) have approved Attendance but Evaluation is still pending final approval.`,
      count: missingEval.length,
      affectedMeetingIds: missingEval.map((r) => r.id),
    });
  }
  const unresolvedGeo = periodRecords.filter((r) => r.state === "Location Not Assigned" || !r.zone || !r.district);
  if (unresolvedGeo.length > 0) {
    anomalies.push({
      id: "unresolved-geo",
      type: "UNRESOLVED_GEOGRAPHY",
      title: "Incomplete Geographic Assignment",
      detail: `${unresolvedGeo.length} Meeting(s) are missing State, Zone, or District assignment.`,
      count: unresolvedGeo.length,
      affectedMeetingIds: unresolvedGeo.map((r) => r.id),
    });
  }
  const rejected = periodRecords.filter((r) => r.operationalStatus === "REJECTED_OR_RETURNED");
  if (rejected.length > 0) {
    anomalies.push({
      id: "rejected-forms",
      type: "REJECTED_FORM",
      title: "Returned / Rejected Forms Requiring Revision",
      detail: `${rejected.length} Meeting(s) have returned forms awaiting Coordinator correction.`,
      count: rejected.length,
      affectedMeetingIds: rejected.map((r) => r.id),
    });
  }
  if (kpis.unlinkedLegacyCount > 0) {
    anomalies.push({
      id: "legacy-unlinked",
      type: "LEGACY_UNLINKED",
      title: "Historical Reports Without Parent Meeting",
      detail: `${kpis.unlinkedLegacyCount} historical report(s) use fallback date mapping.`,
      count: kpis.unlinkedLegacyCount,
      affectedMeetingIds: periodRecords.filter((r) => r.isLegacyUnlinked).map((r) => r.id),
    });
  }

  const forecast = buildForecast(barChartData);

  const scopeLabel =
    role === "ADMIN"
      ? filters.state || "All India — Ministry-Wide"
      : role === "STATE_LEADER"
      ? authUser.state || "Assigned State"
      : role === "ZONE_LEADER"
      ? `${authUser.state || ""} • ${authUser.zone || "Assigned Zone"}`
      : `${authUser.name || authUser.username} (Coordinator)`;

  return {
    summary: {
      totalMeetings: kpis.eligibleReportedMeetings,
      totalMembersAttended: kpis.totalMembersAttended,
      totalPastorsAttended: kpis.totalPastorsAttended,
      totalHeadcount: kpis.totalAttendance,
      totalWcmFollowers: kpis.totalWcmFollowers,
      avgAttendance: kpis.avgAttendance,
      interestedFellowshipCount: kpis.fellowshipInterestedCount,
    },
    pieChartData,
    barChartData,
    meetings: periodRecords,
    allYearMeetings: yearRecords,
    filterMonth: filters.month,
    filterYear: filters.year,

    role,
    scopeLabel,
    period: {
      mode: period.mode,
      label: period.label,
      startDateStr: period.startDateStr,
      endDateStr: period.endDateStr,
      month: filters.month,
      year: filters.year,
      quarter: period.quarter,
      half: period.half,
    },
    kpis,
    growth,
    statusBreakdown,
    geographicCoverage,
    geographicGroupBy: groupBy,
    leaders: {
      stateLeaders: role === "ADMIN" || role === "STATE_LEADER" ? buildLeaderList("STATE_LEADER") : [],
      zonalLeaders: role !== "COORDINATOR" ? buildLeaderList("ZONE_LEADER") : [],
      coordinators: buildLeaderList("COORDINATOR"),
    },
    impact,
    operations: {
      pipeline,
      processingTimes,
      callingCenter,
    },
    insights,
    anomalies,
    forecast,
    filterOptions,
    lastUpdated: new Date().toISOString(),
  };
}
