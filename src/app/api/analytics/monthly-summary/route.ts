import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { parseAuthoritativeDateIST } from "@/lib/date-ist";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import { buildZonePartMap, resolveAuthoritativeCoordinator } from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

function getMeetingDate(r: any): Date {
  if (r.meetingAssignment?.meetingDate) {
    const parsed = parseAuthoritativeDateIST(r.meetingAssignment.meetingDate);
    if (parsed) return parsed.date;
  }
  if (r.attendanceRecord?.date) {
    const parsed = parseAuthoritativeDateIST(r.attendanceRecord.date);
    if (parsed) return parsed.date;
  }
  if (r.afterMeetingReport?.submissionDate) {
    const parsed = parseAuthoritativeDateIST(r.afterMeetingReport.submissionDate);
    if (parsed) return parsed.date;
  }
  if (r.submittedAt) {
    const d = new Date(r.submittedAt);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date(r.createdAt);
}

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["STATE_LEADER", "ZONE_LEADER", "ADMIN", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const { role, state: userState, zone: userZone, id: userId } = authRes.user;

    const { searchParams } = new URL(request.url);
    const filterMonthStr = searchParams.get("month");
    const filterYearStr = searchParams.get("year");

    const now = new Date();
    const filterMonth = filterMonthStr ? parseInt(filterMonthStr) : now.getMonth() + 1;
    const filterYear = filterYearStr ? parseInt(filterYearStr) : now.getFullYear();

    // 1. Build MeetingReport query based on role — exclude DRAFT/unsubmitted records from official statistics
    const whereClause: any = {
      status: { not: "DRAFT" },
      OR: [
        { status: "APPROVED" },
        { attendanceRecord: { status: "COMPLETED" } },
        { afterMeetingReport: { status: "COMPLETED" } },
      ],
    };

    if (role === "COORDINATOR") {
      whereClause.leaderId = userId;
    } else if (role === "STATE_LEADER") {
      if (!userState) {
        return NextResponse.json({
          summary: { 
            totalMeetings: 0, 
            totalMembersAttended: 0, 
            totalPastorsAttended: 0, 
            totalHeadcount: 0, 
            totalWcmFollowers: 0, 
            avgAttendance: 0,
            interestedFellowshipCount: 0 
          },
          pieChartData: [],
          barChartData: [],
          meetings: [],
          allYearMeetings: [],
        });
      }
      whereClause.leader = { state: userState };
    } else if (role === "ZONE_LEADER") {
      if (!userZone) {
        return NextResponse.json({
          summary: { 
            totalMeetings: 0, 
            totalMembersAttended: 0, 
            totalPastorsAttended: 0, 
            totalHeadcount: 0, 
            totalWcmFollowers: 0, 
            avgAttendance: 0,
            interestedFellowshipCount: 0 
          },
          pieChartData: [],
          barChartData: [],
          meetings: [],
          allYearMeetings: [],
        });
      }
      whereClause.leader = { zone: userZone };
    } else if (role === "ADMIN") {
      // Admin sees all reports across all regions
    }

    const zonePartMap = await buildZonePartMap();

    const dbReports = await prisma.meetingReport.findMany({
      where: whereClause,
      include: {
        leader: {
          select: {
            id: true,
            username: true,
            role: true,
            state: true,
            part: true,
            zone: true,
            zoneId: true,
            name: true,
          },
        },
        verificationSheet: true,
        attendanceRecord: true,
        afterMeetingReport: true,
        meetingAssignment: {
          select: {
            id: true,
            referenceId: true,
            meetingDate: true,
            state: true,
            district: true,
            villagePlace: true,
            organizerName: true,
            currentAssignee: {
              select: {
                id: true,
                username: true,
                name: true,
                role: true,
                state: true,
                part: true,
                zone: true,
                zoneId: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // 2. Deduplicate by official parent Meeting identity and extract metrics
    const seenMeetingKeys = new Set<string>();
    const uniqueReports = dbReports.filter((r: any) => {
      const key = r.meetingAssignment?.id || r.id;
      if (seenMeetingKeys.has(key)) return false;
      seenMeetingKeys.add(key);
      return true;
    });

    const mappedReports = uniqueReports.map((r: any) => {
      const meetingDate = getMeetingDate(r);
      const istParsed = parseAuthoritativeDateIST(meetingDate);
      const [istYear, istMonth] = istParsed
        ? istParsed.dateStr.split("-").map(Number)
        : [meetingDate.getFullYear(), meetingDate.getMonth() + 1];
      const members = Number(r.attendanceRecord?.membersAttended) || 0;
      const pastors = Number(r.attendanceRecord?.pastorsAttended) || 0;
      const totalAttended = members + pastors;
      const followers = Number(r.afterMeetingReport?.followingWcmMembersCount) || 0;
      const coordinator = resolveAuthoritativeCoordinator(r);
      const geography = resolveAuthoritativeGeography({
        meeting: r.meetingAssignment,
        leader: coordinator,
        sheet: r.verificationSheet,
        zonePartMap,
      });
      const location = r.attendanceRecord?.location || geography.fullLocationLabel;
      const churchName = r.verificationSheet?.churchMinistryName || r.title || `Outreach Meeting ${r.meetingAssignment?.referenceId || r.reportId}`;

      return {
        id: r.id,
        reportId: r.reportId,
        meetingId: r.meetingAssignment?.id || null,
        meetingReferenceId: r.meetingAssignment?.referenceId || null,
        title: r.title || churchName,
        churchMinistryName: r.verificationSheet?.churchMinistryName || "N/A",
        convenerName: r.verificationSheet?.convenerName || r.meetingAssignment?.organizerName || "N/A",
        contactNumber: r.verificationSheet?.contactNumber || "N/A",
        meetingDates: r.verificationSheet?.meetingDates || "N/A",
        numberOfDays: r.verificationSheet?.numberOfDays || 1,
        date: meetingDate.toISOString(),
        year: istYear,
        month: istMonth,
        location,
        state: geography.state,
        part: geography.part || "",
        zone: geography.zone || "",
        district: geography.district || "",
        village: geography.village || "",
        areaLabel: geography.areaLabel,
        fieldExecuter: r.attendanceRecord?.fieldExecuter || "N/A",
        coordinator: coordinator.name,
        coordinatorName: coordinator.name,
        membersAttended: members,
        pastorsAttended: pastors,
        totalAttended,
        remarks: r.attendanceRecord?.remarks || "",
        overallMeetingOutcome: r.afterMeetingReport?.overallMeetingOutcome || "N/A",
        congregationResponse: r.afterMeetingReport?.congregationResponse || "N/A",
        continueFellowship: r.afterMeetingReport?.continueFellowship ?? null,
        followingWcmMembersCount: followers,
        localChurchInfluence: r.afterMeetingReport?.localChurchInfluence || "N/A",
        networkOfPastors: r.afterMeetingReport?.networkOfPastors || "N/A",
        futureOpportunities: r.afterMeetingReport?.futureOpportunities || [],
        strengthsObserved: r.afterMeetingReport?.strengthsObserved || "",
        challengesObserved: r.afterMeetingReport?.challengesObserved || "",
        opportunityForWcm: r.afterMeetingReport?.opportunityForWcm || "",
        evalCoordinatorName: r.afterMeetingReport?.coordinatorName || "",
        designation: r.afterMeetingReport?.designation || "",
        signature: r.afterMeetingReport?.signature || "",
        verificationStatus: r.verificationSheet?.status || "PENDING",
        attendanceStatus: r.attendanceRecord?.status || "PENDING",
        evaluationStatus: r.afterMeetingReport?.status || "PENDING",
        reportStatus: r.status,
        leader: r.leader,
      };
    });

    // 3. Filter reports by target year
    const reportsInYear = mappedReports.filter((r) => r.year === filterYear);

    // 4. Filter reports by target month
    const reportsInMonth = reportsInYear.filter((r) => r.month === filterMonth);

    const totalMeetings = reportsInMonth.length;
    const totalMembersAttended = reportsInMonth.reduce((sum, r) => sum + r.membersAttended, 0);
    const totalPastorsAttended = reportsInMonth.reduce((sum, r) => sum + r.pastorsAttended, 0);
    const totalHeadcount = reportsInMonth.reduce((sum, r) => sum + r.totalAttended, 0);
    const totalWcmFollowers = reportsInMonth.reduce((sum, r) => sum + r.followingWcmMembersCount, 0);
    const avgAttendance = totalMeetings > 0 ? Math.round(totalHeadcount / totalMeetings) : 0;
    const interestedFellowshipCount = reportsInMonth.filter((r) => r.continueFellowship === true).length;

    // 5. Calculate Location Coverage (Pie Chart Data)
    const locationCounts: Record<string, number> = {};
    reportsInMonth.forEach((r) => {
      const loc = r.location || "Unknown Location";
      locationCounts[loc] = (locationCounts[loc] || 0) + 1;
    });

    const pieChartData = Object.entries(locationCounts).map(([name, count]) => {
      const percentage = totalMeetings > 0 ? Math.round((count / totalMeetings) * 100) : 0;
      return { name, count, percentage };
    });

    // 6. Calculate Monthly Trends for all 12 months (Bar Chart Data)
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    const barChartData = monthNames.map((name, index) => {
      const monthNum = index + 1;
      const reportsForMonth = reportsInYear.filter((r) => r.month === monthNum);

      const meetingsCount = reportsForMonth.length;
      const membersCount = reportsForMonth.reduce((sum, r) => sum + r.membersAttended, 0);
      const pastorsCount = reportsForMonth.reduce((sum, r) => sum + r.pastorsAttended, 0);
      const attendeesCount = reportsForMonth.reduce((sum, r) => sum + r.totalAttended, 0);
      const followersCount = reportsForMonth.reduce((sum, r) => sum + r.followingWcmMembersCount, 0);

      return {
        month: name,
        meetings: meetingsCount,
        members: membersCount,
        pastors: pastorsCount,
        attendees: attendeesCount,
        followers: followersCount,
      };
    });

    return NextResponse.json({
      summary: {
        totalMeetings,
        totalMembersAttended,
        totalPastorsAttended,
        totalHeadcount,
        totalWcmFollowers,
        avgAttendance,
        interestedFellowshipCount,
      },
      pieChartData,
      barChartData,
      meetings: reportsInMonth,
      allYearMeetings: reportsInYear,
      filterMonth,
      filterYear,
    });
  } catch (err) {
    console.error("Analytics monthly summary failed:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
