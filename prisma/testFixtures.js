// Deterministic data for integration and end-to-end tests. Unlike seed.js
// (random, for demos), every number here is fixed, so tests can assert exact
// values. Dates are relative to "now" so the data is always recent.

const DAY_MS = 24 * 60 * 60 * 1000;

const USERS = {
  admin: { email: 'admin@pulse.test', firstName: 'Ada', lastName: 'Admin', role: 'ADMIN' },
  engManager: { email: 'erin.manager@pulse.test', firstName: 'Erin', lastName: 'Manager', role: 'MANAGER' },
  mktManager: { email: 'mo.manager@pulse.test', firstName: 'Mo', lastName: 'Manager', role: 'MANAGER' },
  eng1: { email: 'alex@pulse.test', firstName: 'Alex', lastName: 'Dev', role: 'EMPLOYEE' },
  eng2: { email: 'bea@pulse.test', firstName: 'Bea', lastName: 'Dev', role: 'EMPLOYEE' },
  eng3: { email: 'cal@pulse.test', firstName: 'Cal', lastName: 'Dev', role: 'EMPLOYEE' },
  eng4: { email: 'dee@pulse.test', firstName: 'Dee', lastName: 'Dev', role: 'EMPLOYEE' },
  mkt1: { email: 'max@pulse.test', firstName: 'Max', lastName: 'Marketer', role: 'EMPLOYEE' },
  newbie: { email: 'newbie@pulse.test', firstName: 'Nia', lastName: 'New', role: 'EMPLOYEE' },
};

// Delete in an order that respects foreign keys.
async function resetDatabase(prisma) {
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.emailDigest.deleteMany(),
    prisma.burnoutRisk.deleteMany(),
    prisma.recoveryScore.deleteMany(),
    prisma.afterHoursActivity.deleteMany(),
    prisma.checkIn.deleteMany(),
    prisma.slackIntegration.deleteMany(),
    prisma.team.updateMany({ data: { managerId: null } }),
    prisma.user.updateMany({ data: { managerId: null, teamId: null } }),
    prisma.user.deleteMany(),
    prisma.team.deleteMany(),
    prisma.organizationSettings.deleteMany(),
    prisma.organization.deleteMany(),
  ]);
}

async function seedTestData(prisma, now = new Date()) {
  await resetDatabase(prisma);
  const daysAgo = (n) => new Date(now.getTime() - n * DAY_MS);

  const org = await prisma.organization.create({ data: { name: 'Pulse Test Co' } });
  const teams = {
    engineering: await prisma.team.create({ data: { id: 'team_eng', name: 'Engineering', organizationId: org.id } }),
    marketing: await prisma.team.create({ data: { id: 'team_mkt', name: 'Marketing', organizationId: org.id } }),
    sales: await prisma.team.create({ data: { id: 'team_sales', name: 'Sales', organizationId: org.id } }),
  };

  const teamOf = {
    engManager: teams.engineering, eng1: teams.engineering, eng2: teams.engineering, eng3: teams.engineering, eng4: teams.engineering,
    mktManager: teams.marketing, mkt1: teams.marketing,
    newbie: teams.sales,
  };
  const users = {};
  for (const [key, data] of Object.entries(USERS)) {
    users[key] = await prisma.user.create({ data: { ...data, teamId: teamOf[key]?.id } });
  }
  await prisma.team.update({ where: { id: teams.engineering.id }, data: { managerId: users.engManager.id } });
  await prisma.team.update({ where: { id: teams.marketing.id }, data: { managerId: users.mktManager.id } });

  // Engineering: three people check in on days 1-5 (visible, >= 3 people).
  // Moods 6, 7, 8 average to 7; stress 4, 5, 6 average to 5.
  const engCheckIns = [];
  for (let day = 1; day <= 5; day += 1) {
    engCheckIns.push(
      { userId: users.eng1.id, moodScore: 6, stressLevel: 4, submittedAt: daysAgo(day) },
      { userId: users.eng2.id, moodScore: 7, stressLevel: 5, submittedAt: daysAgo(day) },
      { userId: users.eng3.id, moodScore: 8, stressLevel: 6, submittedAt: daysAgo(day) },
    );
  }
  // Marketing: only one person, so the team must stay hidden.
  const mktCheckIns = [1, 2, 3].map((day) => ({ userId: users.mkt1.id, moodScore: 2, stressLevel: 9, submittedAt: daysAgo(day) }));
  await prisma.checkIn.createMany({ data: [...engCheckIns, ...mktCheckIns].map((c) => ({ ...c, submittedVia: 'web' })) });

  await prisma.burnoutRisk.createMany({
    data: [
      {
        teamId: teams.engineering.id,
        riskScore: 45,
        riskLevel: 'MEDIUM',
        factors: ['high_workload'],
        recommendations: ['Review sprint scope'],
        calculatedAt: daysAgo(1),
        validUntil: daysAgo(-6),
      },
      {
        teamId: teams.marketing.id,
        riskScore: 80,
        riskLevel: 'HIGH',
        factors: ['high_stress'],
        recommendations: ['Schedule 1:1s'],
        calculatedAt: daysAgo(1),
        validUntil: daysAgo(-6),
      },
    ],
  });

  return { org, teams, users };
}

module.exports = { USERS, resetDatabase, seedTestData };
