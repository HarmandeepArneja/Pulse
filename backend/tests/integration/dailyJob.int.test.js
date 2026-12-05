// The daily job and the Slack check-in flow against a real database. Slack
// itself is replaced by a fake client, since tests must not message anyone.
const crypto = require('node:crypto');
const request = require('supertest');
const { PrismaClient } = require('@prisma/client');
const { createApp } = require('../../src/app');
const { testAuth } = require('../../src/middleware/auth');
const { runDailyJob } = require('../../src/services/dailyJob');
const { USERS, seedTestData } = require('../../../prisma/testFixtures');

const prisma = new PrismaClient();
const SECRET = 'integration-signing-secret';
const NOW = new Date();

function fakeSlack(members = []) {
  return {
    users: {
      list: jest.fn(async () => ({ members, response_metadata: { next_cursor: '' } })),
      info: jest.fn(async ({ user }) => ({ user: members.find((m) => m.id === user) })),
    },
    chat: { postMessage: jest.fn(async () => ({ ok: true })) },
    views: { open: jest.fn(async () => ({ ok: true })) },
  };
}
const member = (id, email, extra = {}) => ({ id, team_id: 'T1', profile: { email }, ...extra });

// Check-ins every day of the week, so prompt tests pass on any day they run.
async function checkInEveryDay() {
  const org = await prisma.organization.findFirst();
  await prisma.organizationSettings.create({
    data: {
      organizationId: org.id,
      checkInDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    },
  });
}

beforeEach(() => seedTestData(prisma, NOW));
afterAll(() => prisma.$disconnect());

describe('daily burnout scoring', () => {
  const latestRisk = (teamId) =>
    prisma.burnoutRisk.findFirst({ where: { teamId, userId: null }, orderBy: { calculatedAt: 'desc' } });

  it('scores teams with enough respondents and skips the rest', async () => {
    const result = await runDailyJob({ prisma, minGroupSize: 3, timeZone: 'UTC', now: NOW });

    expect(result).toEqual({ scores: { scored: 1, skipped: 2 }, slack: 'not configured' });
    // Engineering: mood 7, stress 5, 3 of 5 answered. Only stress and
    // participation add points, so the risk is low.
    expect(await latestRisk('team_eng')).toMatchObject({ riskScore: 9, riskLevel: 'LOW', factors: [] });
  });

  it('replaces today’s score instead of adding another when run twice', async () => {
    await runDailyJob({ prisma, minGroupSize: 3, timeZone: 'UTC', now: NOW });
    await runDailyJob({ prisma, minGroupSize: 3, timeZone: 'UTC', now: NOW });
    const todays = await prisma.burnoutRisk.count({
      where: { teamId: 'team_eng', calculatedAt: { gte: new Date(`${NOW.toISOString().slice(0, 10)}T00:00:00Z`) } },
    });
    expect(todays).toBe(1);
  });

  it('shows the new score on the manager dashboard', async () => {
    await runDailyJob({ prisma, minGroupSize: 3, timeZone: 'UTC', now: NOW });
    const app = createApp({ prisma, authenticate: testAuth({ prisma }), allowedOrigins: [], logRequests: false });
    const res = await request(app).get('/api/analytics/teams/team_eng').set('Authorization', `Bearer ${USERS.engManager.email}`);
    expect(res.body.risk).toMatchObject({ riskScore: 9, riskLevel: 'LOW' });
  });
});

describe('daily Slack prompts', () => {
  it('links Slack accounts by email and prompts everyone who has not checked in today', async () => {
    const slack = fakeSlack([
      member('U_ALEX', 'ALEX@pulse.test'),
      member('U_NIA', USERS.newbie.email),
      member('U_BOT', 'bot@pulse.test', { is_bot: true }),
      member('U_GONE', USERS.eng2.email, { deleted: true }),
      member('U_STRANGER', 'stranger@else.where'),
    ]);
    await checkInEveryDay();
    // Alex has already checked in today, so only Nia should get a prompt.
    const alex = await prisma.user.findUnique({ where: { email: USERS.eng1.email } });
    await prisma.checkIn.create({ data: { userId: alex.id, moodScore: 7, submittedAt: NOW } });

    const result = await runDailyJob({ prisma, slackClient: slack, minGroupSize: 3, timeZone: 'UTC', now: NOW });

    expect(result.slack.linkedUsers).toBe(2);
    expect((await prisma.user.findUnique({ where: { email: USERS.newbie.email } })).slackUserId).toBe('U_NIA');
    expect((await prisma.user.findUnique({ where: { email: USERS.eng2.email } })).slackUserId).toBeNull();
    expect(result.slack.prompts).toEqual({ sent: 1, failed: 0 });
    expect(slack.chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({ channel: 'U_NIA' }));
  });

  it('keeps going when one message fails', async () => {
    const slack = fakeSlack([member('U_ALEX', USERS.eng1.email), member('U_NIA', USERS.newbie.email)]);
    slack.chat.postMessage.mockRejectedValueOnce(new Error('channel_not_found'));
    await checkInEveryDay();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const result = await runDailyJob({ prisma, slackClient: slack, minGroupSize: 3, timeZone: 'UTC', now: NOW });
    expect(result.slack.prompts).toEqual({ sent: 1, failed: 1 });
  });
});

describe('Slack check-in form', () => {
  it('saves a check-in from Slack that then shows on the website', async () => {
    const slack = fakeSlack([member('U_NIA', USERS.newbie.email)]);
    const app = createApp({
      prisma,
      authenticate: testAuth({ prisma }),
      allowedOrigins: [],
      logRequests: false,
      slack: { client: slack, signingSecret: SECRET },
    });
    const select = (value) => ({ value: { selected_option: value ? { value: String(value) } : null } });
    const payload = {
      type: 'view_submission',
      user: { id: 'U_NIA' },
      view: {
        callback_id: 'pulse_checkin',
        state: { values: { mood: select(6), energy: select(), stress: select(7), workload: select(), reflection: { value: { value: null } } } },
      },
    };
    const body = new URLSearchParams({ payload: JSON.stringify(payload) }).toString();
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = `v0=${crypto.createHmac('sha256', SECRET).update(`v0:${timestamp}:${body}`).digest('hex')}`;

    const res = await request(app)
      .post('/api/slack/interactions')
      .set({ 'Content-Type': 'application/x-www-form-urlencoded', 'X-Slack-Request-Timestamp': String(timestamp), 'X-Slack-Signature': signature })
      .send(body);
    expect(res.body.response_action).toBe('update');

    const history = await request(app).get('/api/checkins').set('Authorization', `Bearer ${USERS.newbie.email}`);
    expect(history.body.checkIns).toEqual([expect.objectContaining({ moodScore: 6, stressLevel: 7, submittedVia: 'slack' })]);
  });
});
