import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import bcrypt from "bcrypt";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  username: z.string().min(3).max(100),
  name: z.string().optional(),
  password: z.string().min(6),
  phoneNumber: z.string().optional().nullable(),
  role: z.enum(["ADMIN", "COORDINATOR", "STATE_LEADER", "ZONE_LEADER"]),
  state: z.string().nullable().optional(),
  part: z.string().nullable().optional(),
  zone: z.string().nullable().optional(),
});

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER"]);
    if (!authRes.ok) return authRes.response;

    const sessionUser = authRes.user;
    const userRole = sessionUser.role;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const roleFilter = searchParams.get("role")?.trim() || "";
    const includeInactive = searchParams.get("includeInactive") === "true" && userRole === "ADMIN";

    // Build base role-based access scope
    let baseWhere: any = includeInactive ? {} : { isActive: true };
    if (userRole === "STATE_LEADER") {
      baseWhere = {
        ...baseWhere,
        role: { in: ["ZONE_LEADER", "COORDINATOR"] },
        OR: [
          { state: { equals: sessionUser.state || "", mode: "insensitive" } },
          { stateRef: { name: { equals: sessionUser.state || "", mode: "insensitive" } } },
        ],
      };
    } else if (userRole === "ZONE_LEADER") {
      baseWhere = {
        ...baseWhere,
        role: "COORDINATOR",
        parentZonalLeaderId: sessionUser.id,
      };
    }

    // Role filter within allowed scope
    if (roleFilter && roleFilter !== "ALL") {
      if (userRole === "STATE_LEADER" && (roleFilter === "ZONE_LEADER" || roleFilter === "COORDINATOR")) {
        baseWhere.role = roleFilter;
      } else if (userRole === "ADMIN") {
        baseWhere.role = roleFilter;
      }
    }

    // Search by Name, Username, Phone Number, or Email
    if (search) {
      baseWhere.AND = [
        ...(baseWhere.AND || []),
        {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { username: { contains: search, mode: "insensitive" } },
            { phoneNumber: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        },
      ];
    }

    const users = await prisma.user.findMany({
      where: baseWhere,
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
        image: true,
        stateId: true,
        zoneId: true,
        districtId: true,
        parentZonalLeaderId: true,
        stateRef: { select: { id: true, name: true, code: true } },
        zoneRef: { select: { id: true, name: true } },
        districtRef: { select: { id: true, name: true } },
        parentZonalLeader: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        _count: {
          select: {
            subordinateCoordinators: true,
            meetingReports: true,
          },
        },
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(users);
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER"]);
    if (!authRes.ok) return authRes.response;

    const rl = await checkRateLimit(`user:${authRes.user.id}`, {
      namespace: "legacy-user-create",
      max: 20,
      windowSeconds: 300,
    });
    if (!rl.allowed) return rateLimitExceededResponse(rl);

    const session = { user: authRes.user };
    const userRole = authRes.user.role;

    const body = await request.json();
    const validatedData = createUserSchema.parse(body);

    if (userRole === "STATE_LEADER") {
      if (validatedData.role !== "COORDINATOR" || validatedData.state !== session.user.state) {
        return NextResponse.json({ error: "Forbidden: State leaders can only create coordinators in their state" }, { status: 403 });
      }
    } else if (userRole === "ZONE_LEADER") {
      if (validatedData.role !== "COORDINATOR" || validatedData.zone !== session.user.zone) {
        return NextResponse.json({ error: "Forbidden: Zonal leaders can only create coordinators in their zone" }, { status: 403 });
      }
    }

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { username: validatedData.username },
    });
    if (existing) {
      return NextResponse.json({ error: "Username is already taken" }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(validatedData.password, 10);
    const email = `${validatedData.username}@wmlrs.com`; // placeholder for Better Auth email requirement

    // Create user in transaction to ensure consistency
    const user = await prisma.$transaction(async (tx) => {
      const u = await (tx.user as any).create({
        data: {
          username: validatedData.username,
          passwordHash: passwordHash,
          role: validatedData.role,
          name: validatedData.name || validatedData.username,
          phoneNumber: validatedData.phoneNumber || null,
          email: email,
          emailVerified: true,
          state: validatedData.state || null,
          part: validatedData.part || null,
          zone: validatedData.zone || null,
        },
      });

      await tx.account.create({
        data: {
          accountId: email,
          providerId: "credential",
          userId: u.id,
          password: passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      return u;
    }, { maxWait: 10000, timeout: 30000 });

    // Remove passwordHash before returning to client
    const { passwordHash: _ph, ...safeUser } = user;

    return NextResponse.json({ 
      message: "User Created Successfully", 
      user: safeUser, 
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Validation Error", details: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
