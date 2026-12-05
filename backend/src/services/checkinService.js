const DAY_MS = 24 * 60 * 60 * 1000;

function createCheckIn(prisma, userId, input) {
  return prisma.checkIn.create({
    data: { ...input, userId, submittedVia: 'web' },
  });
}

function listCheckIns(prisma, userId, { days }) {
  return prisma.checkIn.findMany({
    where: { userId, submittedAt: { gte: new Date(Date.now() - days * DAY_MS) } },
    orderBy: { submittedAt: 'desc' },
    select: {
      id: true,
      moodScore: true,
      energyLevel: true,
      stressLevel: true,
      workloadLevel: true,
      reflection: true,
      submittedAt: true,
      submittedVia: true,
    },
  });
}

module.exports = { createCheckIn, listCheckIns };
