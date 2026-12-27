import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

const registerDeviceSchema = z.object({
  token: z.string().min(10).max(4096),
  installationId: z.string().max(255).optional(),
  platform: z.enum(["android", "ios", "web"]).default("android"),
  appVersion: z.string().max(64).optional(),
  deviceName: z.string().max(128).optional(),
});

const deregisterDeviceSchema = z.object({
  token: z.string().min(10).max(4096).optional(),
  installationId: z.string().max(255).optional(),
});

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const body = await request.json().catch(() => null);
    const parsed = registerDeviceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid device registration payload", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { token, installationId, platform, appVersion, deviceName } = parsed.data;
    const now = new Date();

    const device = await prisma.$transaction(async tx => {
      if (installationId) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${installationId}))`;
      // Upsert by unique token so account switching on the same phone cleanly reassigns ownership to the authenticated user
      const device = await tx.pushDevice.upsert({
        where: { token },
        create: {
          userId: user.id,
          token,
          installationId: installationId || null,
          platform,
          appVersion: appVersion || null,
          deviceName: deviceName || null,
          isActive: true,
          lastSeenAt: now,
        },
        update: {
          userId: user.id,
          installationId: installationId || undefined,
          platform,
          appVersion: appVersion || undefined,
          deviceName: deviceName || undefined,
          isActive: true,
          lastSeenAt: now,
        },
        select: {
          id: true,
          platform: true,
          appVersion: true,
          isActive: true,
          lastSeenAt: true,
        },
      });

      // Deactivate older tokens for the same installationId owned by another user or rotated
      if (installationId) {
        await tx.pushDevice.updateMany({
          where: {
            installationId,
            token: { not: token },
            isActive: true,
          },
          data: { isActive: false },
        });
      }

      return device;
    });
    return NextResponse.json({ success: true, device });
  } catch (err) {
    console.error("POST /api/notifications/devices error:", err);
    return NextResponse.json({ error: "Failed to register push device" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const body = await request.json().catch(() => ({}));
    const parsed = deregisterDeviceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid deregistration payload" }, { status: 400 });
    }

    const { token, installationId } = parsed.data;
    if (token) {
      await prisma.pushDevice.updateMany({
        where: { token, userId: user.id },
        data: { isActive: false },
      });
    } else if (installationId) {
      await prisma.pushDevice.updateMany({
        where: { installationId, userId: user.id },
        data: { isActive: false },
      });
    } else {
      await prisma.pushDevice.updateMany({
        where: { userId: user.id, isActive: true },
        data: { isActive: false },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/notifications/devices error:", err);
    return NextResponse.json({ error: "Failed to deregister push device" }, { status: 500 });
  }
}
