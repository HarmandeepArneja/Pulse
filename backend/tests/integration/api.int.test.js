// Integration tests: the real Express app, real Prisma queries and a real
// Postgres database. Only sign-in is simulated (testAuth). These catch what
// unit tests with a fake database can't, such as a wrong relation filter or
// a query Postgres rejects.
const request = require('supertest');
const { PrismaClient } = require('@prisma/client');
const { createApp } = require('../../src/app');
const { testAuth } = require('../../src/middleware/auth');
const { findOrCreateUserFromClerk } = require('../../src/services/userService');
const { USERS, seedTestData } = require('../../../prisma/testFixtures');

const prisma = new PrismaClient();
const app = createApp({ prisma, authenticate: testAuth({ prisma }), allowedOrigins: [], logRequests: false });
const as = (user) => ({ Authorization: `Bearer ${user.email}` });

beforeEach(() => seedTestData(prisma));
afterAll(() => prisma.$disconnect());

describe('check-ins', () => {
  it('saves a check-in and returns it in the user’s history', async () => {
    const before = await request(app).get('/api/checkins').set(as(USERS.newbie));
    expect(before.body.checkIns).toHaveLength(0);

    const created = await request(app)
      .post('/api/checkins')
      .set(as(USERS.newbie))
      .send({ moodScore: 9, stressLevel: 2, reflection: 'Great first week' });
    expect(created.status).toBe(201);

    const after = await request(app).get('/api/checkins').set(as(USERS.newbie));
    expect(after.body.checkIns).toEqual([
      expect.objectContaining({ moodScore: 9, stressLevel: 2, reflection: 'Great first week', submittedVia: 'web' }),
    ]);
  });

  it('never returns another person’s check-ins', async () => {
    const res = await request(app).get('/api/checkins').set(as(USERS.eng1));
    expect(res.body.checkIns).toHaveLength(5);
    expect(res.body.checkIns.every((c) => c.moodScore === 6)).toBe(true);
  });
});

describe('team analytics', () => {
  it('gives a manager exact averages for their team', async () => {
    const res = await request(app).get('/api/analytics/teams/team_eng?days=7').set(as(USERS.engManager));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      memberCount: 5,
      respondents: 3,
      participationRate: 60,
      suppressed: false,
      summary: { averageMood: 7, averageStress: 5 },
      risk: { riskLevel: 'MEDIUM' },
    });
    expect(res.body.daily.filter((d) => d.averageMood === 7)).toHaveLength(5);
  });

  it('hides a team with fewer than three respondents, including its risk', async () => {
    const res = await request(app).get('/api/analytics/teams/team_mkt').set(as(USERS.mktManager));
    expect(res.body).toMatchObject({ respondents: 1, suppressed: true, summary: null, risk: null, daily: [] });
  });

  it('hides other teams from a manager', async () => {
    const res = await request(app).get('/api/analytics/teams/team_mkt').set(as(USERS.engManager));
    expect(res.status).toBe(404);
  });

  it('gives admins every team in the company overview', async () => {
    const res = await request(app).get('/api/analytics/company').set(as(USERS.admin));
    const byName = Object.fromEntries(res.body.teams.map((t) => [t.team.name, t]));
    expect(Object.keys(byName).sort()).toEqual(['Engineering', 'Marketing', 'Sales']);
    expect(byName.Engineering).toMatchObject({ suppressed: false, risk: { riskLevel: 'MEDIUM' } });
    expect(byName.Marketing).toMatchObject({ suppressed: true, risk: null });
    expect(byName.Sales).toMatchObject({ respondents: 0, memberCount: 1, suppressed: true });
  });
});

describe('first sign-in', () => {
  const clerkUser = (email) => ({
    primaryEmailAddressId: 'e1',
    emailAddresses: [{ id: 'e1', emailAddress: email }],
    firstName: 'Sam',
    lastName: 'Signup',
    imageUrl: null,
  });

  it('links a Clerk account to an existing user with the same email', async () => {
    const user = await findOrCreateUserFromClerk(prisma, 'clerk_alex', async () => clerkUser('ALEX@pulse.test'));
    expect(user.firstName).toBe('Alex');
    expect((await prisma.user.findUnique({ where: { email: 'alex@pulse.test' } })).clerkId).toBe('clerk_alex');
  });

  it('creates a new employee for an unknown email, once', async () => {
    const fetchUser = jest.fn(async () => clerkUser('sam@pulse.test'));
    const first = await findOrCreateUserFromClerk(prisma, 'clerk_sam', fetchUser);
    const second = await findOrCreateUserFromClerk(prisma, 'clerk_sam', fetchUser);
    expect(first.id).toBe(second.id);
    expect(first.role).toBe('EMPLOYEE');
    expect(fetchUser).toHaveBeenCalledTimes(1);
  });
});
