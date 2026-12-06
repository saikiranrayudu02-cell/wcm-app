import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedUser {
  id: string;
  username: string;
  name: string;
  role: string;
  isActive: boolean;
  state: string | null;
  zone: string | null;
  district: string | null;
  part: string | null;
  stateId: string | null;
  zoneId: string | null;
  districtId: string | null;
  parentZonalLeaderId: string | null;
}

export async function requireActiveSession(
  allowedRoles?: string[]
): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse }
> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || !session.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      isActive: true,
      state: true,
      zone: true,
      district: true,
      part: true,
      stateId: true,
      zoneId: true,
      districtId: true,
      parentZonalLeaderId: true,
    },
  });

  if (!dbUser) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!dbUser.isActive) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account has been deactivated. Contact an administrator." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(dbUser.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Insufficient permissions" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: dbUser };
}

export function canUserAccessReport(
  user: AuthenticatedUser,
  report: {
    leaderId: string;
    leader?: {
      state?: string | null;
      zone?: string | null;
      stateId?: string | null;
      zoneId?: string | null;
      parentZonalLeaderId?: string | null;
    } | null;
    verificationSheet?: {
      state?: string | null;
      zone?: string | null;
    } | null;
  }
): boolean {
  if (user.role === "ADMIN") return true;
  if (user.id === report.leaderId) return true;

  if (user.role === "STATE_LEADER") {
    if (user.stateId && report.leader?.stateId) {
      return user.stateId === report.leader.stateId;
    }
    return Boolean(
      user.state &&
        (report.leader?.state === user.state ||
          report.verificationSheet?.state === user.state)
    );
  }

  if (user.role === "ZONE_LEADER") {
    if (report.leader?.parentZonalLeaderId) {
      return report.leader.parentZonalLeaderId === user.id;
    }
    if (user.zoneId && report.leader?.zoneId) {
      return user.zoneId === report.leader.zoneId;
    }
    return Boolean(
      user.zone &&
        (report.leader?.zone
          ? report.leader.zone === user.zone
          : report.verificationSheet?.zone === user.zone)
    );
  }

  return false;
}
