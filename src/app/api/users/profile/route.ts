import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import { buildZonePartMap, resolveMeetingDisplayTitle } from "@/lib/meeting-workflow";
import bcrypt from "bcrypt";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateProfileSchema = z.object({
  name: z.string().min(1, "Name cannot be empty").optional(),
  phoneNumber: z.string().optional().nullable(),
  email: z.string().email("Invalid email address").optional(),
  address: z.string().max(500).optional().nullable(),
  bloodGroup: z.string().max(16).optional().nullable(),
  currentPassword: z.string().optional().nullable(),
  newPassword: z.string().min(6, "New password must be at least 6 characters").optional().nullable(),
  image: z.string().optional().nullable(),
});

// GET /api/users/profile - Fetch current logged-in user's profile and stats
export async function GET() {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const userId = authRes.user.id;

    const user: any = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        state: true,
        zone: true,
        district: true,
        part: true,
        stateId: true,
        zoneId: true,
        districtId: true,
        districtRef: { select: { id: true, name: true, zone: { select: { id: true, name: true } } } },
        image: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            meetingReports: true,
            meetingConfirmations: true,
            receivedNotifications: true,
          },
        },
      } as any,
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const zonePartMap = await buildZonePartMap();
    const geography = resolveAuthoritativeGeography({
      leader: {
        state: user.state,
        zone: user.zone,
        part: user.part,
        stateId: user.stateId,
        zoneId: user.zoneId,
        districtRel: user.districtRef
          ? {
              id: user.districtRef.id,
              name: user.districtRef.name,
              zone: user.districtRef.zone,
            }
          : null,
      },
      meeting: {
        state: user.state,
        district: user.district || user.districtRef?.name || null,
      },
      zonePartMap,
    });

    // Authoritative distinct Meeting counts scoped to the user's role & territory
    let meetingWhere: any = { status: { not: "CANCELLED" } };
    if (user.role === "COORDINATOR") {
      meetingWhere = {
        status: { not: "CANCELLED" },
        OR: [
          { currentAssigneeId: userId },
          { originalLeaderId: userId },
          { meetingReport: { leaderId: userId } },
        ],
      };
    } else if (user.role === "ZONE_LEADER") {
      meetingWhere = {
        status: { not: "CANCELLED" },
        OR: [
          { currentAssigneeId: userId },
          { originalLeaderId: userId },
          ...(user.zoneId
            ? [{ currentAssignee: { zoneId: user.zoneId } }]
            : user.zone
            ? [{ currentAssignee: { zone: user.zone } }]
            : []),
        ],
      };
    } else if (user.role === "STATE_LEADER") {
      meetingWhere = {
        status: { not: "CANCELLED" },
        OR: [
          { currentAssigneeId: userId },
          { originalLeaderId: userId },
          ...(user.state ? [{ state: user.state }] : []),
        ],
      };
    }

    const authorizedMeetings: any[] = await (prisma as any).meeting.findMany({
      where: meetingWhere,
      select: {
        id: true,
        referenceId: true,
        meetingDate: true,
        organizerName: true,
        status: true,
        createdAt: true,
        meetingReport: {
          select: {
            id: true,
            reportId: true,
            title: true,
            status: true,
            submittedAt: true,
            createdAt: true,
            verificationSheet: {
              select: {
                churchMinistryName: true,
                convenerName: true,
              },
            },
          },
        },
      },
      orderBy: { meetingDate: "desc" },
    });

    const assignedMeetings = authorizedMeetings.length;
    const completedMeetings = authorizedMeetings.filter(
      (m) => m.status === "COMPLETED" || m.meetingReport?.status === "APPROVED"
    ).length;
    const pendingMeetings = Math.max(0, assignedMeetings - completedMeetings);
    const completionRate =
      assignedMeetings > 0 ? Math.round((completedMeetings / assignedMeetings) * 100) : 0;

    const recentReports = authorizedMeetings.slice(0, 8).map((m) => ({
      id: m.meetingReport?.id || m.id,
      reportId: m.meetingReport?.reportId || m.referenceId,
      meetingId: m.id,
      meetingReferenceId: m.referenceId,
      title: resolveMeetingDisplayTitle({
        churchMinistryName: m.meetingReport?.verificationSheet?.churchMinistryName,
        convenerName: m.meetingReport?.verificationSheet?.convenerName,
        organizerName: m.organizerName,
        title: m.meetingReport?.title,
        referenceId: m.referenceId,
        reportId: m.meetingReport?.reportId,
      }),
      churchMinistryName: m.meetingReport?.verificationSheet?.churchMinistryName || null,
      status: m.meetingReport?.status || m.status,
      meetingDate: m.meetingDate,
      submittedAt: m.meetingReport?.submittedAt || null,
      createdAt: m.meetingReport?.createdAt || m.createdAt,
    }));

    // Backward-compatible lookup for address & blood_group before migration is applied
    let extendedProfile: { address?: string | null; blood_group?: string | null } = {};
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT address, blood_group FROM users WHERE id = $1 LIMIT 1`,
        userId
      );
      if (rows?.[0]) extendedProfile = rows[0];
    } catch {
      // Columns may not exist yet if additive migration hasn't been applied
    }

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        address: extendedProfile.address ?? null,
        bloodGroup: extendedProfile.blood_group ?? null,
        role: user.role,
        isActive: Boolean(user.isActive),
        state: geography.state,
        zone: geography.zone,
        district: geography.district,
        part: geography.part,
        areaLabel: geography.areaLabel,
        geography,
        image: user.image,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      stats: {
        totalReports: user._count?.meetingReports ?? 0,
        totalConfirmations: user._count?.meetingConfirmations ?? 0,
        unreadNotifications: user._count?.receivedNotifications ?? 0,
        contribution: {
          assignedMeetings,
          completedMeetings,
          pendingMeetings,
          completionRate,
        },
        recentReports,
      },
    });
  } catch (err: any) {
    console.error("GET /api/users/profile error:", err);
    return NextResponse.json({ error: err.message || "Failed to load profile" }, { status: 500 });
  }
}

// PUT /api/users/profile - Update user profile details (ROLE CANNOT BE EDITED)
export async function PUT(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const userId = authRes.user.id;
    const rl = await checkRateLimit(`user:${userId}`, {
      namespace: "profile-update",
      max: 20,
      windowSeconds: 300,
    });
    if (!rl.allowed) return rateLimitExceededResponse(rl);
    const body = await request.json();
    const validatedData = updateProfileSchema.parse(body);

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Role cannot be edited by the user!
    // We strictly prepare update payload without allowing any role change.
    const updateData: any = {};

    if (validatedData.name !== undefined && validatedData.name.trim() !== "") {
      updateData.name = validatedData.name.trim();
    }

    if (validatedData.phoneNumber !== undefined) {
      updateData.phoneNumber = validatedData.phoneNumber ? validatedData.phoneNumber.trim() : null;
    }

    if (validatedData.image !== undefined) {
      updateData.image = validatedData.image;
    }

    if (validatedData.email !== undefined && validatedData.email.trim() !== "") {
      const newEmail = validatedData.email.trim().toLowerCase();
      // Check if email is already taken by another user
      if (newEmail !== existingUser.email.toLowerCase()) {
        const emailExists = await prisma.user.findFirst({
          where: {
            email: newEmail,
            NOT: { id: userId },
          },
        });
        if (emailExists) {
          return NextResponse.json({ error: "This email address is already in use" }, { status: 400 });
        }
        updateData.email = newEmail;
      }
    }

    let newPasswordHash: string | null = null;
    if (validatedData.newPassword) {
      if (!validatedData.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to change your password" },
          { status: 400 }
        );
      }

      const isMatch = await bcrypt.compare(validatedData.currentPassword, existingUser.passwordHash);
      if (!isMatch) {
        return NextResponse.json({ error: "Current password does not match" }, { status: 400 });
      }

      newPasswordHash = await bcrypt.hash(validatedData.newPassword, 10);
      updateData.passwordHash = newPasswordHash;
    }

    const columns = await prisma.$queryRaw<{column_name:string}[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema=current_schema() AND table_name='users'
      AND column_name IN ('address','blood_group')`;
    const available = new Set(columns.map(c => c.column_name));
    if ((!available.has("address") && validatedData.address?.trim()) ||
        (!available.has("blood_group") && validatedData.bloodGroup?.trim())) {
      return NextResponse.json({error:"Profile fields need a database update. No changes were saved."},{status:503});
    }

    // Execute in transaction to keep Better Auth account & extended fields in sync
    const updatedUser = await prisma.$transaction(async (tx) => {
      if (available.has("address") && validatedData.address !== undefined) {
        await tx.$executeRawUnsafe(
          `UPDATE users SET address = $1 WHERE id = $2`,
          validatedData.address ? validatedData.address.trim() : null,
          userId
        );
      }
      if (available.has("blood_group") && validatedData.bloodGroup !== undefined) {
        await tx.$executeRawUnsafe(
          `UPDATE users SET blood_group = $1 WHERE id = $2`,
          validatedData.bloodGroup ? validatedData.bloodGroup.trim() : null,
          userId
        );
      }
      const u = await (tx.user as any).update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          username: true,
          name: true,
          email: true,
          phoneNumber: true,
          role: true,
          state: true,
          zone: true,
          part: true,
          image: true,
          updatedAt: true,
        },
      });

      // Update Better Auth account credentials if password or email changed
      if (newPasswordHash || updateData.email) {
        const accountUpdate: any = {};
        if (newPasswordHash) accountUpdate.password = newPasswordHash;
        if (updateData.email) accountUpdate.accountId = updateData.email;

        await tx.account.updateMany({
          where: { userId: userId, providerId: "credential" },
          data: accountUpdate,
        });
      }

      return u;
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      message: "Profile details updated successfully",
      user: updatedUser,
    });
  } catch (err: any) {
    console.error("PUT /api/users/profile error:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message || "Validation failed" }, { status: 400 });
    }
    return NextResponse.json({ error: err.message || "Failed to update profile" }, { status: 500 });
  }
}
