import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [
    totalUsers,
    inactiveUsers,
    usersWithoutHierarchy,
    totalMeetings,
    totalReports,
    orphanReports,
    bookingsCount,
    completedVerifications,
    answeredCalls,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: false } }),
    prisma.user.count({
      where: {
        role: { in: ["STATE_LEADER", "ZONE_LEADER", "COORDINATOR"] },
        stateId: null,
      },
    }),
    prisma.meeting.count(),
    prisma.meetingReport.count(),
    prisma.meetingReport.count({ where: { meetingAssignment: null } }),
    prisma.meetingBooking.count(),
    prisma.verificationSheet.count({ where: { status: "COMPLETED" } }),
    prisma.callAttempt.count({ where: { status: "COMPLETED" } }),
  ]);

  console.log(
    JSON.stringify(
      {
        totalUsers,
        inactiveUsers,
        usersWithoutHierarchy,
        totalMeetings,
        totalReports,
        orphanReports,
        bookingsCount,
        completedVerifications,
        answeredCalls,
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
