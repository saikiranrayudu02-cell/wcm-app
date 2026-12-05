import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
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
        state: true,
        zone: true,
        district: true,
        part: true,
        districtRef: { select: { name: true } },
        image: true,
        createdAt: true,
        updatedAt: true,
        meetingReports: {
          select: {
            id: true,
            reportId: true,
            status: true,
            submittedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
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
        state: user.state,
        zone: user.zone,
        district: user.district || user.districtRef?.name || null,
        part: user.part,
        image: user.image,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      stats: {
        totalReports: user._count?.meetingReports ?? 0,
        totalConfirmations: user._count?.meetingConfirmations ?? 0,
        unreadNotifications: user._count?.receivedNotifications ?? 0,
        recentReports: user.meetingReports ?? [],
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

    // Persist address & bloodGroup — never silently suppress DB errors
    if (validatedData.address !== undefined || validatedData.bloodGroup !== undefined) {
      try {
        if (validatedData.address !== undefined) {
          await prisma.$executeRawUnsafe(
            `UPDATE users SET address = $1 WHERE id = $2`,
            validatedData.address ? validatedData.address.trim() : null,
            userId
          );
        }
        if (validatedData.bloodGroup !== undefined) {
          await prisma.$executeRawUnsafe(
            `UPDATE users SET blood_group = $1 WHERE id = $2`,
            validatedData.bloodGroup ? validatedData.bloodGroup.trim() : null,
            userId
          );
        }
      } catch (dbErr: any) {
        console.error("PUT /api/users/profile extended fields error:", dbErr);
        return NextResponse.json(
          {
            error:
              "Residential address and blood group require the pending database migration (20261204_add_user_address_blood_group) to be applied before saving.",
          },
          { status: 503 }
        );
      }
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

    // Execute in transaction to keep Better Auth account in sync
    const updatedUser = await prisma.$transaction(async (tx) => {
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
    });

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
