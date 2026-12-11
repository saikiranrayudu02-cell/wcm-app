export type UserRole = "ADMIN" | "STATE_LEADER" | "ZONE_LEADER" | "COORDINATOR";

export type AnalyticsPeriodMode =
  | "monthly"
  | "quarterly"
  | "half_yearly"
  | "annual"
  | "custom";

export type GeoGroupBy = "state" | "part" | "zone" | "district" | "village";

export type OperationalMeetingStatus =
  | "ASSIGNED"
  | "NOT_STARTED"
  | "VERIFICATION_IN_PROGRESS"
  | "UNDER_REVIEW"
  | "VERIFICATION_APPROVED"
  | "ATTENDANCE_PENDING"
  | "EVALUATION_PENDING"
  | "FULLY_COMPLETED"
  | "REJECTED_OR_RETURNED"
  | "CANCELLED";

export interface AnalyticsQueryFilters {
  periodMode: AnalyticsPeriodMode;
  month: number;
  year: number;
  quarter?: number; // 1..4
  half?: number; // 1..2
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  state?: string;
  part?: string;
  zone?: string;
  district?: string;
  village?: string;
  stateLeaderId?: string;
  zonalLeaderId?: string;
  coordinatorId?: string;
  meetingStatus?: string;
  verificationStatus?: string;
  attendanceStatus?: string;
  evaluationStatus?: string;
  outcome?: string;
  fellowship?: "ALL" | "YES" | "NO" | "NOT_EVALUATED";
  groupBy?: GeoGroupBy;
}

export interface AnalyticsSummaryKpis {
  totalAssignedMeetings: number;
  eligibleReportedMeetings: number;
  completedMeetings: number;
  inProgressMeetings: number;
  pendingMeetings: number;
  verificationApprovedCount: number;
  rejectedOrReturnedCount: number;
  unlinkedLegacyCount: number;
  approvedAttendanceCount: number;
  totalMembersAttended: number;
  totalPastorsAttended: number;
  totalAttendance: number;
  avgAttendance: number;
  approvedEvaluationCount: number;
  totalWcmFollowers: number;
  fellowshipInterestedCount: number;
  fellowshipNotInterestedCount: number;
  fellowshipNotEvaluatedCount: number;
  fellowshipInterestRate: number | null;
}

export interface GrowthMetricDelta {
  current: number;
  previous: number;
  delta: number;
  percentChange: number | null;
  direction: "up" | "down" | "flat";
  hasBaseline: boolean;
}

export interface GrowthComparisonBlock {
  label: string;
  previousLabel: string;
  isIncompleteCurrentPeriod: boolean;
  meetings: GrowthMetricDelta;
  completedMeetings: GrowthMetricDelta;
  totalAttendance: GrowthMetricDelta;
  pastorsAttended: GrowthMetricDelta;
  wcmFollowers: GrowthMetricDelta;
  fellowshipInterested: GrowthMetricDelta;
}

export interface MonthlyTrendPoint {
  month: string;
  monthNum: number;
  meetings: number;
  completedMeetings: number;
  members: number;
  pastors: number;
  attendees: number;
  followers: number;
  fellowshipInterested: number;
}

export interface GeographicCoverageItem {
  key: string;
  name: string;
  state: string;
  part: string | null;
  zone: string | null;
  district: string | null;
  village: string | null;
  count: number;
  completedCount: number;
  attendance: number;
  pastors: number;
  followers: number;
  fellowshipInterested: number;
  pendingWorkload: number;
  percentage: number;
}

export interface StatusDistributionItem {
  status: OperationalMeetingStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface LeaderAnalyticsItem {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  state: string;
  part: string | null;
  zone: string | null;
  district: string | null;
  assignedZones: number;
  assignedDistricts: number;
  coordinatorNetworkSize: number;
  assignedMeetings: number;
  completedMeetings: number;
  pendingMeetings: number;
  totalAttendance: number;
  followers: number;
  pendingReviews: number;
  returnedForms: number;
  completionRate: number;
}

export interface FormPipelineCounts {
  formType: "VERIFICATION" | "ATTENDANCE" | "EVALUATION";
  label: string;
  pending: number;
  submitted: number;
  forwardedToState: number;
  forwardedToAdmin: number;
  completed: number;
  rejected: number;
}

export interface ProcessingTimeMetric {
  stage: string;
  avgHours: number | null;
  sampleSize: number;
  note: string;
}

export interface CallingCenterAnalytics {
  authorized: boolean;
  totalAttempts: number;
  uniqueContacts: number;
  answeredCalls: number;
  missedCalls: number;
  pendingInitialCalls: number;
  retryEligibleCalls: number;
  lockedAnsweredCalls: number;
  avgDurationSeconds: number | null;
  scheduledFollowUps: number;
}

export interface QualitativeInsightEntry {
  meetingId: string;
  meetingReferenceId: string;
  churchMinistryName: string;
  date: string;
  coordinatorName: string;
  localChurchInfluence: string;
  networkOfPastors: string;
  congregationResponse: string;
  strengthsObserved: string;
  challengesObserved: string;
  opportunityForWcm: string;
}

export interface MinistryImpactAnalytics {
  fellowship: {
    interested: number;
    notInterested: number;
    notEvaluated: number;
    interestRateAmongEvaluated: number | null;
  };
  outcomes: { name: string; count: number; percentage: number }[];
  congregationResponses: { name: string; count: number; percentage: number }[];
  futureOpportunities: { name: string; count: number }[];
  qualitativeEntries: QualitativeInsightEntry[];
}

export interface SmartInsightItem {
  id: string;
  severity: "info" | "positive" | "warning";
  title: string;
  detail: string;
  metricValue?: string;
}

export interface AnomalyIndicatorItem {
  id: string;
  type:
    | "MISSING_ATTENDANCE"
    | "MISSING_EVALUATION"
    | "UNRESOLVED_GEOGRAPHY"
    | "REJECTED_FORM"
    | "LEGACY_UNLINKED";
  title: string;
  detail: string;
  count: number;
  affectedMeetingIds: string[];
}

export interface ForecastSummary {
  available: boolean;
  reason?: string;
  nextMonthLabel?: string;
  projectedMeetings?: number;
  projectedAttendance?: number;
  meetingRange?: [number, number];
  attendanceRange?: [number, number];
  methodology: string;
  assumptions: string[];
}

export interface DetailedMeetingRecord {
  id: string;
  reportId: string;
  meetingId: string | null;
  meetingReferenceId: string | null;
  title: string;
  churchMinistryName: string;
  convenerName: string;
  contactNumber: string;
  meetingDates: string;
  numberOfDays: number;
  date: string;
  istDateStr: string;
  year: number;
  month: number;
  location: string;
  state: string;
  part: string;
  zone: string;
  district: string;
  village: string;
  areaLabel: string;
  fieldExecuter: string;
  coordinator: string;
  coordinatorName: string;
  coordinatorId: string;
  membersAttended: number | null;
  pastorsAttended: number | null;
  totalAttended: number | null;
  remarks: string;
  overallMeetingOutcome: string;
  congregationResponse: string;
  continueFellowship: boolean | null;
  followingWcmMembersCount: number | null;
  localChurchInfluence: string;
  networkOfPastors: string;
  futureOpportunities: string[];
  strengthsObserved: string;
  challengesObserved: string;
  opportunityForWcm: string;
  evalCoordinatorName: string;
  designation: string;
  signature: string;
  verificationStatus: string;
  attendanceStatus: string;
  evaluationStatus: string;
  operationalStatus: OperationalMeetingStatus;
  reportStatus: string;
  isAttendanceApproved: boolean;
  isEvaluationApproved: boolean;
  isLegacyUnlinked: boolean;
}

export interface AnalyticsFilterOptions {
  states: string[];
  parts: string[];
  zones: string[];
  districts: string[];
  villages: string[];
  coordinators: { id: string; name: string; zone: string | null; state: string | null }[];
  zonalLeaders: { id: string; name: string; zone: string | null; state: string | null }[];
  stateLeaders: { id: string; name: string; state: string | null }[];
  outcomes: string[];
}

export interface EnterpriseAnalyticsPayload {
  // Backward-compatible legacy keys
  summary: {
    totalMeetings: number;
    totalMembersAttended: number;
    totalPastorsAttended: number;
    totalHeadcount: number;
    totalWcmFollowers: number;
    avgAttendance: number;
    interestedFellowshipCount: number;
  };
  pieChartData: { name: string; count: number; percentage: number }[];
  barChartData: MonthlyTrendPoint[];
  meetings: DetailedMeetingRecord[];
  allYearMeetings: DetailedMeetingRecord[];
  filterMonth: number;
  filterYear: number;

  // Enterprise Intelligence keys
  role: UserRole;
  scopeLabel: string;
  period: {
    mode: AnalyticsPeriodMode;
    label: string;
    startDateStr: string;
    endDateStr: string;
    month: number;
    year: number;
    quarter: number;
    half: number;
  };
  kpis: AnalyticsSummaryKpis;
  growth: {
    previousPeriod: GrowthComparisonBlock;
    yearOverYear: GrowthComparisonBlock;
  };
  statusBreakdown: StatusDistributionItem[];
  geographicCoverage: GeographicCoverageItem[];
  geographicGroupBy: GeoGroupBy;
  leaders: {
    stateLeaders: LeaderAnalyticsItem[];
    zonalLeaders: LeaderAnalyticsItem[];
    coordinators: LeaderAnalyticsItem[];
  };
  impact: MinistryImpactAnalytics;
  operations: {
    pipeline: FormPipelineCounts[];
    processingTimes: ProcessingTimeMetric[];
    callingCenter: CallingCenterAnalytics;
  };
  insights: SmartInsightItem[];
  anomalies: AnomalyIndicatorItem[];
  forecast: ForecastSummary;
  filterOptions: AnalyticsFilterOptions;
  lastUpdated: string;
}
