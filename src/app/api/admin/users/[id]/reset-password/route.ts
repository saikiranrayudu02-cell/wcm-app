import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import bcrypt from "bcrypt";
import { z } from "zod";

export const dynamic = "force-dynamic";

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string().min(8),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;
    const sessionUser = authRes.user;

    const rl = await checkRateLimit(`user:${sessionUser.id}`, {
      namespace: "admin-reset-password",
      max: 15,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl);
    }

    const { id: targetUserId } = await props.params;
    const body = await request.json();
    const validated = resetPasswordSchema.parse(body);

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const passwordHash = await bcrypt.hash(validated.newPassword, 10);

    await prisma.$transaction(async (tx) => {
      // 1. Update user passwordHash
      await tx.user.update({
        where: { id: targetUserId },
        data: { passwordHash: passwordHash },
      });

      // 2. Update Better Auth account password & revoke active sessions
      await tx.account.updateMany({
        where: { userId: targetUserId, providerId: "credential" },
        data: { password: passwordHash },
      });

      await tx.session.deleteMany({
        where: { userId: targetUserId },
      });

      // 3. Log audit event
      await tx.organizationAuditLog.create({
        data: {
          action: "PASSWORD_RESET",
          actorId: sessionUser.id,
          targetUserId: targetUserId,
          entityType: "USER",
          entityId: targetUserId,
          remarks: `Admin ${sessionUser.name || sessionUser.username} securely reset password for user '${targetUser.username}'`,
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      message: `Password for ${targetUser.username} reset successfully`,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    console.error("POST /api/admin/users/[id]/reset-password error:", error);
    return NextResponse.json({ error: "Failed to reset password" }, { status: 500 });
  }
}
