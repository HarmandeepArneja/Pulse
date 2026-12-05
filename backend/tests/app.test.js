const request = require('supertest');
const { createApp } = require('../src/app');
const { HttpError } = require('../src/lib/httpError');

const employee = {
  id: 'user_1',
  email: 'alex@example.com',
  firstName: 'Alex',
  lastName: 'Dev',
  avatar: null,
  role: 'EMPLOYEE',
  teamId: 'team_1',
};

// A stand-in for Clerk: the "x-test-user" header decides who is signed in.
function fakeAuth(users) {
  return (req, res, next) => {
    const user = users[req.get('x-test-user')];
    if (!user) throw new HttpError(401, 'You need to sign in');
    req.user = user;
    next();
  };
}

function buildApp(prismaOverrides = {}) {
  const prisma = {
    checkIn: {
      create: jest.fn(async ({ data }) => ({ id: 'checkin_1', ...data })),
      findMany: jest.fn(async () => []),
    },
    ...prismaOverrides,
  };
  const app = createApp({
    prisma,
    authenticate: fakeAuth({ employee }),
    allowedOrigins: ['http://localhost:3000'],
    logRequests: false,
  });
  return { app, prisma };
}

describe('GET /api/health', () => {
  it('responds without authentication', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('authentication and roles', () => {
  it('rejects signed-out requests with 401', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
  });

  it('returns the signed-in user without internal fields', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/me').set('x-test-user', 'employee');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(employee);
  });

  it('blocks employees from manager-only routes with 403', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/analytics/mood-trends').set('x-test-user', 'employee');
    expect(res.status).toBe(403);
  });
});

describe('POST /api/checkins', () => {
  it('saves a valid check-in for the signed-in user', async () => {
    const { app, prisma } = buildApp();
    const res = await request(app)
      .post('/api/checkins')
      .set('x-test-user', 'employee')
      .send({ moodScore: 7, stressLevel: 4, reflection: '  Busy but fine  ' });

    expect(res.status).toBe(201);
    expect(prisma.checkIn.create).toHaveBeenCalledWith({
      data: {
        moodScore: 7,
        stressLevel: 4,
        reflection: 'Busy but fine',
        userId: 'user_1',
        submittedVia: 'web',
      },
    });
  });

  it.each([
    [{}, 'moodScore'],
    [{ moodScore: 0 }, 'moodScore'],
    [{ moodScore: 11 }, 'moodScore'],
    [{ moodScore: 5.5 }, 'moodScore'],
    [{ moodScore: 5, reflection: 'x'.repeat(1001) }, 'reflection'],
  ])('rejects %j with 400', async (body, field) => {
    const { app, prisma } = buildApp();
    const res = await request(app).post('/api/checkins').set('x-test-user', 'employee').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
    expect(prisma.checkIn.create).not.toHaveBeenCalled();
  });

  it('ignores attempts to write a check-in as someone else', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/api/checkins')
      .set('x-test-user', 'employee')
      .send({ moodScore: 5, userId: 'someone_else' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/checkins', () => {
  it('lists only the caller’s check-ins and defaults to 30 days', async () => {
    const { app, prisma } = buildApp();
    const res = await request(app).get('/api/checkins').set('x-test-user', 'employee');
    expect(res.status).toBe(200);
    const { where } = prisma.checkIn.findMany.mock.calls[0][0];
    expect(where.userId).toBe('user_1');
    const daysBack = (Date.now() - where.submittedAt.gte.getTime()) / 86_400_000;
    expect(Math.round(daysBack)).toBe(30);
  });

  it('rejects an out-of-range days value', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/checkins?days=9999').set('x-test-user', 'employee');
    expect(res.status).toBe(400);
  });
});

describe('error handling', () => {
  it('hides internal error details behind a generic 500', async () => {
    const { app } = buildApp({
      checkIn: { findMany: jest.fn(async () => { throw new Error('connection to db.internal failed'); }) },
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/api/checkins').set('x-test-user', 'employee');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Something went wrong');
  });

  it('returns JSON 404s for unknown routes', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api/nope').set('x-test-user', 'employee');
    expect(res.status).toBe(404);
  });
});
