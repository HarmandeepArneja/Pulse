const request = require('supertest');
const { createApp } = require('../src/app');
const { aggregateCheckIns } = require('../src/services/analyticsService');

const now = new Date('2026-12-05T15:00:00Z');
const daysAgo = (n) => new Date(now.getTime() - n * 86_400_000).toISOString();
const checkIn = (userId, n, moodScore, stressLevel = 5) => ({ userId, submittedAt: daysAgo(n), moodScore, stressLevel });

describe('aggregateCheckIns', () => {
  const options = { days: 7, memberCount: 5, minGroupSize: 3, now };

  it('withholds everything when fewer than the minimum group responded', () => {
    const result = aggregateCheckIns([checkIn('a', 1, 2), checkIn('b', 1, 9), checkIn('b', 2, 8)], options);
    expect(result).toMatchObject({ respondents: 2, suppressed: true, summary: null, daily: [] });
  });

  it('averages the period and reports participation', () => {
    const data = [checkIn('a', 1, 6, 4), checkIn('b', 1, 8, 2), checkIn('c', 2, 7, 6)];
    const result = aggregateCheckIns(data, options);
    expect(result.suppressed).toBe(false);
    expect(result.participationRate).toBe(60);
    expect(result.summary).toEqual({ averageMood: 7, averageStress: 4, moodChange: null });
  });

  it('hides individual days with too few respondents', () => {
    const data = [checkIn('a', 1, 6), checkIn('b', 1, 8), checkIn('c', 1, 7), checkIn('a', 3, 2)];
    const daily = aggregateCheckIns(data, options).daily;
    expect(daily).toHaveLength(7);
    expect(daily.find((d) => d.date === daysAgo(1).slice(0, 10)).averageMood).toBe(7);
    const lonelyDay = daily.find((d) => d.date === daysAgo(3).slice(0, 10));
    expect(lonelyDay).toMatchObject({ respondents: 1, averageMood: null });
  });

  it('compares with the previous period only when it is large enough too', () => {
    const current = [checkIn('a', 1, 6), checkIn('b', 1, 6), checkIn('c', 1, 6)];
    const previous = [checkIn('a', 9, 8), checkIn('b', 9, 8), checkIn('c', 9, 8)];
    expect(aggregateCheckIns([...current, ...previous], options).summary.moodChange).toBe(-2);
    expect(aggregateCheckIns([...current, previous[0]], options).summary.moodChange).toBeNull();
  });
});

describe('analytics routes', () => {
  const users = {
    employee: { id: 'e1', role: 'EMPLOYEE' },
    manager: { id: 'm1', role: 'MANAGER' },
    admin: { id: 'a1', role: 'ADMIN' },
  };

  function buildApp() {
    const teams = [
      { id: 'team_1', name: 'Engineering', managerId: 'm1', _count: { members: 4 } },
      { id: 'team_2', name: 'Sales', managerId: 'm2', _count: { members: 3 } },
    ];
    const visible = (where) => teams.filter((t) => (!where.managerId || t.managerId === where.managerId) && (!where.id || t.id === where.id));
    const prisma = {
      team: {
        findMany: jest.fn(async ({ where }) => visible(where)),
        findFirst: jest.fn(async ({ where }) => visible(where)[0] ?? null),
      },
      checkIn: {
        findMany: jest.fn(async () => [
          checkIn('u1', 1, 6), checkIn('u2', 1, 7), checkIn('u3', 1, 8),
        ].map((c) => ({ ...c, submittedAt: new Date().toISOString() }))),
      },
      burnoutRisk: {
        findFirst: jest.fn(async () => ({ riskScore: 45, riskLevel: 'MEDIUM', factors: [], recommendations: [] })),
      },
    };
    const authenticate = (req, res, next) => {
      req.user = users[req.get('x-test-user')];
      next();
    };
    return createApp({ prisma, authenticate, allowedOrigins: [], logRequests: false });
  }

  it('blocks employees', async () => {
    const res = await request(buildApp()).get('/api/analytics/teams').set('x-test-user', 'employee');
    expect(res.status).toBe(403);
  });

  it('lists only the teams a manager manages', async () => {
    const res = await request(buildApp()).get('/api/analytics/teams').set('x-test-user', 'manager');
    expect(res.body.teams.map((t) => t.id)).toEqual(['team_1']);
  });

  it('returns 404 when a manager asks for another team', async () => {
    const res = await request(buildApp()).get('/api/analytics/teams/team_2').set('x-test-user', 'manager');
    expect(res.status).toBe(404);
  });

  it('returns aggregates and risk for the manager’s own team', async () => {
    const res = await request(buildApp()).get('/api/analytics/teams/team_1?days=14').set('x-test-user', 'manager');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ team: { name: 'Engineering' }, days: 14, respondents: 3, suppressed: false });
    expect(res.body.risk.riskLevel).toBe('MEDIUM');
    expect(res.body.daily).toHaveLength(14);
  });

  it('keeps the company overview for admins only', async () => {
    const app = buildApp();
    expect((await request(app).get('/api/analytics/company').set('x-test-user', 'manager')).status).toBe(403);
    const res = await request(app).get('/api/analytics/company').set('x-test-user', 'admin');
    expect(res.status).toBe(200);
    expect(res.body.teams).toHaveLength(2);
  });

  it('rejects periods outside 7-90 days', async () => {
    const res = await request(buildApp()).get('/api/analytics/teams/team_1?days=365').set('x-test-user', 'manager');
    expect(res.status).toBe(400);
  });
});
