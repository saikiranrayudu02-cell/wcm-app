import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { getZoneForState, isValidState, isValidDistrict } from "@/lib/geographic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(request.url);
    const state = searchParams.get("state")?.trim();
    const district = searchParams.get("district")?.trim();

    if (!state || !district) {
      return NextResponse.json(
        { error: "Both state and district query parameters are required" },
        { status: 400 }
      );
    }

    const dbState = await prisma.state.findFirst({
      where: { name: { equals: state, mode: "insensitive" } },
    });
    const dbDistrict = await prisma.district.findFirst({
      where: {
        name: { equals: district, mode: "insensitive" },
        ...(dbState ? { zone: { stateId: dbState.id } } : {}),
      },
      include: { zone: true },
    });

    // Validate state and district against either DB hierarchy or static India catalog
    if (!dbState && !isValidState(state)) {
      return NextResponse.json(
        { error: `Invalid state: "${state}"` },
        { status: 400 }
      );
    }

    if (!dbDistrict && !isValidDistrict(state, district)) {
      return NextResponse.json(
        { error: `Invalid district "${district}" for state "${state}"` },
        { status: 400 }
      );
    }

    const canonicalZone = dbDistrict?.zone?.name || getZoneForState(state);
    const stateVariations =
      state.toLowerCase() === "andhra pradesh" ? [state, "AP"] : [state];

    const candidates = await prisma.user.findMany({
      where: {
        isActive: true,
        OR: [
          // State Leader for this state
          {
            role: "STATE_LEADER",
            OR: [
              ...(dbState ? [{ stateId: dbState.id }] : []),
              { state: { in: stateVariations, mode: "insensitive" } },
              { state: "National Headquarters" },
            ],
          },
          // Zonal Leader for this state / zone
          {
            role: "ZONE_LEADER",
            OR: [
              ...(dbDistrict?.zoneId ? [{ zoneId: dbDistrict.zoneId }] : []),
              ...(dbState ? [{ stateId: dbState.id }] : []),
              { state: { in: stateVariations, mode: "insensitive" } },
              ...(dbDistrict?.zone?.name
                ? [{ zone: { equals: dbDistrict.zone.name, mode: "insensitive" as const } }]
                : []),
            ],
          },
          // Coordinator for this state / zone / district
          {
            role: "COORDINATOR",
            OR: [
              ...(dbDistrict ? [{ districtId: dbDistrict.id }] : []),
              ...(dbDistrict?.zoneId ? [{ zoneId: dbDistrict.zoneId }] : []),
              ...(dbState ? [{ stateId: dbState.id }] : []),
              { state: { in: stateVariations, mode: "insensitive" } },
              { district: { equals: district, mode: "insensitive" } },
              { part: { contains: district, mode: "insensitive" } },
            ],
          },
        ],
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
        phoneNumber: true,
        email: true,
        image: true,
      },
    });

    // Compute active workload for each candidate
    const candidateIds = candidates.map((c) => c.id);
    const activeMeetings = await prisma.meeting.findMany({
      where: {
        currentAssigneeId: { in: candidateIds },
        status: {
          in: [
            "ASSIGNED_TO_LEADER",
            "ACCEPTED_BY_LEADER",
            "SELF_HANDLED_BY_LEADER",
            "FORWARDED_TO_COORDINATOR",
            "IN_PROGRESS",
          ],
        },
      },
      select: {
        currentAssigneeId: true,
      },
    });

    const workloadMap = new Map<string, number>();
    activeMeetings.forEach((m: { currentAssigneeId: string | null }) => {
      if (m.currentAssigneeId) {
        workloadMap.set(
          m.currentAssigneeId,
          (workloadMap.get(m.currentAssigneeId) || 0) + 1
        );
      }
    });

    // Format and rank candidates
    const rolePriority: Record<string, number> = {
      STATE_LEADER: 1,
      ZONE_LEADER: 2,
      COORDINATOR: 3,
    };

    const results = candidates.map((c: any) => {
      const activeCount = workloadMap.get(c.id) || 0;
      return {
        id: c.id,
        name: c.name,
        username: c.username,
        role: c.role,
        state: c.state || state,
        district: c.district || c.part || district,
        zone: c.zone || canonicalZone,
        part: c.part,
        phoneNumber: c.phoneNumber || null,
        email: c.email,
        image: c.image || null,
        activeMeetingsCount: activeCount,
        availabilityStatus:
          activeCount === 0
            ? "Available"
            : `${activeCount} Active Assignment${activeCount > 1 ? "s" : ""}`,
        isAvailable: activeCount < 5,
      };
    });

    results.sort((a, b) => {
      const rA = rolePriority[a.role] || 99;
      const rB = rolePriority[b.role] || 99;
      if (rA !== rB) return rA - rB;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json({
      state,
      district,
      zone: canonicalZone,
      totalEligible: results.length,
      leaders: results,
    });
  } catch (error: any) {
    console.error("GET /api/meetings/eligible-leaders error:", error);
    return NextResponse.json(
      { error: "Internal server error discovering eligible leaders" },
      { status: 500 }
    );
  }
}
