const { HttpError } = require('../lib/httpError');

const DAY_MS = 24 * 60 * 60 * 1000;

// Privacy rule: never show an aggregate built from fewer than this many
// people. With 1 or 2 respondents a manager could work out who said what,
// so those numbers are withheld ("suppressed") instead of shown.
const DEFAULT_MIN_GROUP_SIZE = 3;

function average(values) {
  const present = values.filter((v) => typeof v === 'number');
  if (present.length === 0) return null;
  return Math.round((present.reduce((sum, v) => sum + v, 0) / present.length) * 10) / 10;
}

const distinctUsers = (checkIns) => new Set(checkIns.map((c) => c.userId)).size;
const utcDateKey = (date) => new Date(date).toISOString().slice(0, 10);

// Pure function: raw check-ins in, anonymized aggregates out. Expects
// check-ins covering two periods (the current one and the one before it)
// so it can report a trend.
function aggregateCheckIns(checkIns, { days, memberCount, minGroupSize, now = new Date() }) {
  const periodStart = now.getTime() - days * DAY_MS;
  const current = checkIns.filter((c) => new Date(c.submittedAt).getTime() >= periodStart);
  const previous = checkIns.filter((c) => new Date(c.submittedAt).getTime() < periodStart);

  const respondents = distinctUsers(current);
  const suppressed = respondents < minGroupSize;
  const base = {
    memberCount,
    respondents,
    participationRate: memberCount > 0 ? Math.round((respondents / memberCount) * 100) : 0,
    minGroupSize,
    suppressed,
  };
  if (suppressed) return { ...base, summary: null, daily: [] };

  const averageMood = average(current.map((c) => c.moodScore));
  const previousMood = distinctUsers(previous) >= minGroupSize ? average(previous.map((c) => c.moodScore)) : null;

  const byDay = new Map();
  for (const checkIn of current) {
    const key = utcDateKey(checkIn.submittedAt);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(checkIn);
  }

  const daily = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = utcDateKey(now.getTime() - offset * DAY_MS);
    const entries = byDay.get(date) ?? [];
    const dayRespondents = distinctUsers(entries);
    const visible = dayRespondents >= minGroupSize;
    daily.push({
      date,
      respondents: dayRespondents,
      averageMood: visible ? average(entries.map((c) => c.moodScore)) : null,
      averageStress: visible ? average(entries.map((c) => c.stressLevel)) : null,
    });
  }

  return {
    ...base,
    summary: {
      averageMood,
      averageStress: average(current.map((c) => c.stressLevel)),
      moodChange: previousMood === null ? null : Math.round((averageMood - previousMood) * 10) / 10,
    },
    daily,
  };
}

// Admins can see every team; managers only the teams they manage.
function visibleTeamsWhere(user) {
  const where = { isActive: true };
  if (user.role !== 'ADMIN') where.managerId = user.id;
  return where;
}

function listVisibleTeams(prisma, user) {
  return prisma.team.findMany({
    where: visibleTeamsWhere(user),
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}

async function loadTeamCheckIns(prisma, teamId, days, now) {
  return prisma.checkIn.findMany({
    where: {
      user: { teamId, isActive: true },
      submittedAt: { gte: new Date(now.getTime() - 2 * days * DAY_MS) },
    },
    // Only what aggregation needs: no reflections or other personal text.
    select: { userId: true, moodScore: true, stressLevel: true, submittedAt: true },
  });
}

// Only a score that hasn't expired: an old score could describe a team that
// has since changed, or one that no longer has enough respondents to score.
function latestTeamRisk(prisma, teamId, now) {
  return prisma.burnoutRisk.findFirst({
    where: { teamId, userId: null, validUntil: { gt: now } },
    orderBy: { calculatedAt: 'desc' },
    select: { riskScore: true, riskLevel: true, factors: true, recommendations: true, calculatedAt: true },
  });
}

async function getTeamAnalytics(prisma, user, teamId, { days, minGroupSize, now = new Date() }) {
  const team = await prisma.team.findFirst({
    where: { ...visibleTeamsWhere(user), id: teamId },
    select: { id: true, name: true, _count: { select: { members: { where: { isActive: true } } } } },
  });
  // 404 rather than 403, so the response doesn't confirm the team exists.
  if (!team) throw new HttpError(404, 'Team not found');

  const [checkIns, risk] = await Promise.all([
    loadTeamCheckIns(prisma, team.id, days, now),
    latestTeamRisk(prisma, team.id, now),
  ]);
  const analytics = aggregateCheckIns(checkIns, { days, memberCount: team._count.members, minGroupSize, now });

  return {
    team: { id: team.id, name: team.name },
    days,
    ...analytics,
    // A risk score is derived from the same individual data, so it is hidden too.
    risk: analytics.suppressed ? null : risk,
  };
}

async function getCompanyOverview(prisma, { days, minGroupSize, now = new Date() }) {
  const teams = await prisma.team.findMany({
    where: { isActive: true },
    select: { id: true, name: true, _count: { select: { members: { where: { isActive: true } } } } },
    orderBy: { name: 'asc' },
  });

  return Promise.all(
    teams.map(async (team) => {
      const [checkIns, risk] = await Promise.all([
        loadTeamCheckIns(prisma, team.id, days, now),
        latestTeamRisk(prisma, team.id, now),
      ]);
      const analytics = aggregateCheckIns(checkIns, {
        days,
        memberCount: team._count.members,
        minGroupSize,
        now,
      });
      // The overview is a table, so it leaves out the day-by-day series.
      return {
        team: { id: team.id, name: team.name },
        memberCount: analytics.memberCount,
        respondents: analytics.respondents,
        participationRate: analytics.participationRate,
        suppressed: analytics.suppressed,
        summary: analytics.summary,
        risk: analytics.suppressed || !risk ? null : { riskScore: risk.riskScore, riskLevel: risk.riskLevel },
      };
    }),
  );
}

module.exports = {
  DEFAULT_MIN_GROUP_SIZE,
  aggregateCheckIns,
  listVisibleTeams,
  getTeamAnalytics,
  getCompanyOverview,
};
