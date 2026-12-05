// Rule-based burnout risk scoring for a team.
//
// Why rules and not machine learning: the rules are free to run, easy to
// explain to a manager ("stress is high and mood dropped"), and easy to test.
// Each rule turns one signal into points; the points add up to 0-100.

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 14; // look at the last two weeks
const HALF_WINDOW_DAYS = WINDOW_DAYS / 2;
const RISK_VALID_DAYS = 7;

// Maximum points per signal. Mood and stress matter most; a falling trend and
// low participation are early warnings.
const WEIGHTS = { lowMood: 40, highStress: 30, decliningMood: 15, lowParticipation: 15 };

const RECOMMENDATIONS = {
  low_mood: 'Mood is low across the team. Ask in your next team meeting what is draining people, and act on one thing.',
  high_stress: 'Stress is high. Review deadlines and on-call load, and cut or move the least important work.',
  declining_mood: 'Mood has dropped over the last week. Check whether something changed, such as a launch, a reorg or extra hours.',
  low_participation: 'Fewer people are checking in. Remind the team that answers are anonymous and only shown as team averages.',
};
const ALL_CLEAR = 'No warning signs this week. Keep doing what works and keep an eye on the trend.';

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const distinctUsers = (checkIns) => new Set(checkIns.map((c) => c.userId)).size;

function average(values) {
  const present = values.filter((v) => typeof v === 'number');
  return present.length ? present.reduce((sum, v) => sum + v, 0) / present.length : null;
}

function riskLevelFor(score) {
  if (score >= 85) return 'CRITICAL';
  if (score >= 70) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  return 'LOW';
}

// Pure function: check-ins from the last 14 days in, a risk assessment out.
// Returns null when fewer than minGroupSize people answered, because a score
// built from one or two people could reveal how those individuals feel.
function scoreTeam(checkIns, { memberCount, minGroupSize, now = new Date() }) {
  const windowStart = now.getTime() - WINDOW_DAYS * DAY_MS;
  const recent = checkIns.filter((c) => new Date(c.submittedAt).getTime() >= windowStart);
  const respondents = distinctUsers(recent);
  if (respondents < minGroupSize) return null;

  const mood = average(recent.map((c) => c.moodScore));
  const stress = average(recent.map((c) => c.stressLevel));

  // Trend: compare the latest week with the week before. Each half must pass
  // the privacy rule on its own, or the comparison is skipped.
  const splitAt = now.getTime() - HALF_WINDOW_DAYS * DAY_MS;
  const lastWeek = recent.filter((c) => new Date(c.submittedAt).getTime() >= splitAt);
  const weekBefore = recent.filter((c) => new Date(c.submittedAt).getTime() < splitAt);
  const moodDrop =
    distinctUsers(lastWeek) >= minGroupSize && distinctUsers(weekBefore) >= minGroupSize
      ? average(weekBefore.map((c) => c.moodScore)) - average(lastWeek.map((c) => c.moodScore))
      : 0;

  const participation = memberCount > 0 ? respondents / memberCount : 1;

  // Each rule maps a signal onto 0..1: 0 is healthy, 1 is the worst case.
  const points = {
    lowMood: clamp01((7 - mood) / 4) * WEIGHTS.lowMood, // mood 7+ scores 0, mood 3 or lower scores max
    highStress: stress === null ? 0 : clamp01((stress - 4) / 5) * WEIGHTS.highStress, // 4 or lower is 0, 9+ is max
    decliningMood: clamp01(moodDrop / 2) * WEIGHTS.decliningMood, // a 2-point weekly drop is max
    lowParticipation: clamp01((0.7 - participation) / 0.5) * WEIGHTS.lowParticipation, // 70%+ is 0, 20% or lower is max
  };
  const riskScore = Math.round(Object.values(points).reduce((sum, p) => sum + p, 0));

  // Factors are named only when a signal is clearly unhealthy, so managers
  // aren't sent chasing small wobbles.
  const factors = [];
  if (mood < 6) factors.push('low_mood');
  if (stress !== null && stress >= 6.5) factors.push('high_stress');
  if (moodDrop >= 1) factors.push('declining_mood');
  if (participation < 0.5) factors.push('low_participation');

  return {
    riskScore,
    riskLevel: riskLevelFor(riskScore),
    factors,
    recommendations: factors.length ? factors.map((f) => RECOMMENDATIONS[f]) : [ALL_CLEAR],
  };
}

const utcDay = (date) => new Date(date).toISOString().slice(0, 10);

// Scores every active team and saves the results. Safe to run more than once
// a day: it replaces today's score instead of adding a second one.
async function scoreAllTeams(prisma, { minGroupSize, now = new Date() }) {
  const teams = await prisma.team.findMany({
    where: { isActive: true },
    select: { id: true, _count: { select: { members: { where: { isActive: true } } } } },
  });
  const dayStart = new Date(`${utcDay(now)}T00:00:00.000Z`);
  const result = { scored: 0, skipped: 0 };

  for (const team of teams) {
    const checkIns = await prisma.checkIn.findMany({
      where: { user: { teamId: team.id, isActive: true }, submittedAt: { gte: new Date(now.getTime() - WINDOW_DAYS * DAY_MS) } },
      select: { userId: true, moodScore: true, stressLevel: true, submittedAt: true },
    });
    const risk = scoreTeam(checkIns, { memberCount: team._count.members, minGroupSize, now });
    if (!risk) {
      result.skipped += 1;
      continue;
    }
    await prisma.$transaction([
      prisma.burnoutRisk.deleteMany({ where: { teamId: team.id, userId: null, calculatedAt: { gte: dayStart } } }),
      prisma.burnoutRisk.create({
        data: {
          teamId: team.id,
          ...risk,
          calculatedAt: now,
          validUntil: new Date(now.getTime() + RISK_VALID_DAYS * DAY_MS),
        },
      }),
    ]);
    result.scored += 1;
  }
  return result;
}

module.exports = { scoreTeam, scoreAllTeams, riskLevelFor, RECOMMENDATIONS };
