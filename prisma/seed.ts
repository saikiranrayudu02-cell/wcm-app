import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

interface SeedUserData {
  username: string;
  password: string;
  role: Role;
  name: string;
  email: string;
  phoneNumber: string;
  state: string;
  zone: string;
  part: string;
}

const defaultUsers: SeedUserData[] = [
  {
    username: "admin",
    password: "Password@123",
    role: Role.ADMIN,
    name: "Jagadeesh",
    email: "admin@wmlrs.com",
    phoneNumber: "+91 98480 12345",
    state: "National Headquarters",
    zone: "Central",
    part: "HQ",
  },
  {
    username: "coordinator",
    password: "Password@123",
    role: Role.COORDINATOR,
    name: "Rajesh",
    email: "coordinator@wmlrs.com",
    phoneNumber: "+91 98480 23456",
    state: "Andhra Pradesh",
    zone: "Zone 3",
    part: "Konaseema",
  },
  {
    username: "zoneleader",
    password: "Password@123",
    role: Role.ZONE_LEADER,
    name: "Teja",
    email: "zoneleader@wmlrs.com",
    phoneNumber: "+91 98480 34567",
    state: "Andhra Pradesh",
    zone: "Zone 3",
    part: "North Andhra",
  },
  {
    username: "stateleader",
    password: "Password@123",
    role: Role.STATE_LEADER,
    name: "Pradeep",
    email: "stateleader@wmlrs.com",
    phoneNumber: "+91 98480 45678",
    state: "Andhra Pradesh",
    zone: "Zone 3",
    part: "AP",
  },
];

async function main() {
  console.log("🌱 Seeding ministry hierarchy (Andhra Pradesh, Zones, Districts)...");

  const apState = await prisma.state.upsert({
    where: { name: "Andhra Pradesh" },
    update: { code: "AP", isActive: true },
    create: { name: "Andhra Pradesh", code: "AP", isActive: true },
  });

  const zone3 = await prisma.zone.upsert({
    where: { stateId_name: { stateId: apState.id, name: "Zone 3" } },
    update: { isActive: true },
    create: { name: "Zone 3", stateId: apState.id, isActive: true },
  });

  const northAndhraZone = await prisma.zone.upsert({
    where: { stateId_name: { stateId: apState.id, name: "North Andhra" } },
    update: { isActive: true },
    create: { name: "North Andhra", stateId: apState.id, isActive: true },
  });

  const zone3Districts = ["Konaseema", "Kakinada", "East Godavari", "West Godavari", "Eluru"];
  let konaseemaDistrictId: string | null = null;
  for (const dName of zone3Districts) {
    const d = await prisma.district.upsert({
      where: { zoneId_name: { zoneId: zone3.id, name: dName } },
      update: { isActive: true },
      create: { name: dName, zoneId: zone3.id, isActive: true },
    });
    if (dName === "Konaseema") konaseemaDistrictId = d.id;
  }

  for (const dName of ["Visakhapatnam", "Vizianagaram", "Srikakulam", "Anakapalli"]) {
    await prisma.district.upsert({
      where: { zoneId_name: { zoneId: northAndhraZone.id, name: dName } },
      update: { isActive: true },
      create: { name: dName, zoneId: northAndhraZone.id, isActive: true },
    });
  }

  console.log("🌱 Seeding standard system accounts (Admin, Coordinator, Zonal Leader, State Leader)...");

  const createdUsers: Record<string, string> = {};

  for (const u of defaultUsers) {
    const passwordHash = await bcrypt.hash(u.password, 10);

    const stateId = u.role === Role.ADMIN ? null : apState.id;
    const zoneId = u.role === Role.ZONE_LEADER || u.role === Role.COORDINATOR ? zone3.id : null;
    const districtId = u.role === Role.COORDINATOR ? konaseemaDistrictId : null;
    const districtName = u.role === Role.COORDINATOR ? "Konaseema" : null;
    
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: u.username },
          { email: u.email }
        ]
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          username: u.username,
          passwordHash: passwordHash,
          role: u.role,
          name: u.name,
          email: u.email,
          phoneNumber: u.phoneNumber,
          emailVerified: true,
          state: u.state,
          part: u.part,
          zone: u.zone,
          district: districtName,
          stateId,
          zoneId,
          districtId,
          isActive: true,
        },
      });

      await prisma.account.create({
        data: {
          accountId: u.email,
          providerId: "credential",
          userId: user.id,
          password: passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      console.log(`✓ Created account: ${u.username} (${u.role}) - ${u.email}`);
    } else {
      // Ensure user details and password hash are up to date
      await prisma.user.update({
        where: { id: user.id },
        data: {
          username: u.username,
          passwordHash: passwordHash,
          role: u.role,
          name: u.name,
          email: u.email,
          phoneNumber: u.phoneNumber,
          emailVerified: true,
          state: u.state,
          part: u.part,
          zone: u.zone,
          district: districtName,
          stateId,
          zoneId,
          districtId,
          isActive: true,
        },
      });

      // Ensure Account record exists and has valid password hash
      const account = await prisma.account.findFirst({
        where: {
          userId: user.id,
          providerId: "credential",
        },
      });

      if (!account) {
        await prisma.account.create({
          data: {
            accountId: u.email,
            providerId: "credential",
            userId: user.id,
            password: passwordHash,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      } else {
        await prisma.account.update({
          where: { id: account.id },
          data: {
            accountId: u.email,
            password: passwordHash,
            updatedAt: new Date(),
          },
        });
      }

      console.log(`✓ Updated / synchronized account: ${u.username} (${u.role}) - ${u.email}`);
    }

    createdUsers[u.username] = user.id;
  }

  if (createdUsers.coordinator && createdUsers.zoneleader) {
    await prisma.user.update({
      where: { id: createdUsers.coordinator },
      data: { parentZonalLeaderId: createdUsers.zoneleader },
    });
    console.log("✓ Linked coordinator -> parentZonalLeader (zoneleader)");
  }

  console.log("✅ Seeding completed: All 4 key role accounts are ready and active.");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

