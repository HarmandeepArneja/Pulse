const request = require('supertest');
const { createApp } = require('../src/app');
const { findUsersToPrompt, localDate, localWeekday } = require('../src/services/dailyJob');

describe('GET /api/cron/daily', () => {
  const prisma = {
    team: { findMany: jest.fn(async () => []) },
  };
  const build = (cronSecret) =>
    createApp({ prisma, authenticate: (req, res, next) => next(), allowedOrigins: [], logRequests: false, cronSecret });

  it('runs the daily job for the scheduler', async () => {
    const res = await request(build('a-long-cron-secret-123')).get('/api/cron/daily').set('Authorization', 'Bearer a-long-cron-secret-123');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ scores: { scored: 0, skipped: 0 }, slack: 'not configured' });
  });

  it('refuses a missing or wrong secret', async () => {
    const app = build('a-long-cron-secret-123');
    expect((await request(app).get('/api/cron/daily')).status).toBe(401);
    expect((await request(app).get('/api/cron/daily').set('Authorization', 'Bearer guess')).status).toBe(401);
  });

  it('refuses everyone when no secret is configured', async () => {
    expect((await request(build(undefined)).get('/api/cron/daily').set('Authorization', 'Bearer ')).status).toBe(401);
  });
});

describe('time zone helpers', () => {
  // 03:00 UTC on Saturday is still Friday evening in Toronto.
  const instant = new Date('2026-12-05T03:00:00Z');

  it('works out the local date and weekday', () => {
    expect(localDate(instant, 'UTC')).toBe('2026-12-05');
    expect(localWeekday(instant, 'UTC')).toBe('saturday');
    expect(localDate(instant, 'America/Toronto')).toBe('2026-12-04');
    expect(localWeekday(instant, 'America/Toronto')).toBe('friday');
  });
});

describe('findUsersToPrompt', () => {
  const now = new Date('2026-12-07T14:00:00Z'); // a Monday
  const user = (id, { settings, checkedInAt } = {}) => ({
    id,
    firstName: id,
    slackUserId: `U_${id}`,
    team: settings === undefined ? null : { organization: { settings } },
    checkIns: checkedInAt ? [{ submittedAt: new Date(checkedInAt) }] : [],
  });
  const prismaWith = (users) => ({ user: { findMany: jest.fn(async () => users) } });
  const names = async (users) =>
    (await findUsersToPrompt(prismaWith(users), { now, timeZone: 'America/Toronto' })).map((u) => u.id);

  it('prompts people who have not checked in today', async () => {
    expect(await names([user('fresh'), user('done', { checkedInAt: '2026-12-07T13:30:00Z' })])).toEqual(['fresh']);
  });

  it('counts "today" in the team time zone', async () => {
    // 02:00 UTC Monday is Sunday evening in Toronto, so it was yesterday.
    expect(await names([user('sundayNight', { checkedInAt: '2026-12-07T02:00:00Z' })])).toEqual(['sundayNight']);
  });

  it('respects the organisation’s check-in settings', async () => {
    const users = [
      user('off', { settings: { checkInEnabled: false, checkInDays: ['monday'] } }),
      user('notToday', { settings: { checkInEnabled: true, checkInDays: ['tuesday'] } }),
      user('today', { settings: { checkInEnabled: true, checkInDays: ['monday'] } }),
    ];
    expect(await names(users)).toEqual(['today']);
  });

  it('defaults to weekdays only', async () => {
    const saturday = new Date('2026-12-05T14:00:00Z');
    const result = await findUsersToPrompt(prismaWith([user('a')]), { now: saturday, timeZone: 'UTC' });
    expect(result).toEqual([]);
  });
});
