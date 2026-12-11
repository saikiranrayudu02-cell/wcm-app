import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { z } from "zod";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  isActive: z.boolean(),
  remarks: z.string().trim().max(255).optional(),
});

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;
    const sessionUser = authRes.user;

    const { id: targetUserId } = await props.params;

    if (sessionUser.id === targetUserId) {
      return NextResponse.json({ error: "You cannot deactivate your own administrative account." }, { status: 400 });
    }

    const body = await request.json();
    const validated = statusSchema.parse(body);

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const action = validated.isActive ? "USER_REACTIVATED" : "USER_DEACTIVATED";

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: validated.isActive },
      });

      if (!validated.isActive) {
        await tx.session.deleteMany({
          where: { userId: targetUserId },
        });
      }

      await tx.organizationAuditLog.create({
        data: {
          action,
          actorId: sessionUser.id,
          targetUserId: targetUserId,
          entityType: "USER",
          entityId: targetUserId,
          previousState: { isActive: targetUser.isActive },
          newState: { isActive: validated.isActive },
          remarks: validated.remarks || `Admin ${sessionUser.name || sessionUser.username} set status to ${validated.isActive ? "ACTIVE" : "DEACTIVATED"} for ${targetUser.username}`,
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      message: `User account ${validated.isActive ? "activated" : "deactivated"} successfully`,
      isActive: validated.isActive,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    console.error("POST /api/admin/users/[id]/status error:", error);
    return NextResponse.json({ error: "Failed to update user status" }, { status: 500 });
  }
}
