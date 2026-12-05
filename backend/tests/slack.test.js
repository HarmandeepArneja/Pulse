const crypto = require('node:crypto');
const request = require('supertest');
const { createApp } = require('../src/app');
const { verifySlackSignature } = require('../src/slack/verifySignature');
const { parseCheckInSubmission, checkInModal, checkInPromptMessage } = require('../src/slack/messages');

const SECRET = 'test-signing-secret';

function sign(body, { timestamp = Math.floor(Date.now() / 1000), secret = SECRET } = {}) {
  const signature = `v0=${crypto.createHmac('sha256', secret).update(`v0:${timestamp}:${body}`).digest('hex')}`;
  return { 'X-Slack-Request-Timestamp': String(timestamp), 'X-Slack-Signature': signature };
}

// The submitted state of the check-in form, as Slack sends it.
function submittedView({ mood, stress, reflection } = {}) {
  const select = (value) => ({ value: { selected_option: value === undefined ? null : { value: String(value) } } });
  return {
    callback_id: 'pulse_checkin',
    state: {
      values: {
        mood: select(mood),
        energy: select(undefined),
        stress: select(stress),
        workload: select(undefined),
        reflection: { value: { value: reflection ?? null } },
      },
    },
  };
}

describe('verifySlackSignature', () => {
  const body = 'command=%2Fpulse';
  const verify = (headers, overrides = {}) =>
    verifySlackSignature({
      signingSecret: SECRET,
      timestamp: headers['X-Slack-Request-Timestamp'],
      signature: headers['X-Slack-Signature'],
      rawBody: body,
      ...overrides,
    });

  it('accepts a request signed with the shared secret', () => {
    expect(verify(sign(body))).toBe(true);
  });

  it('rejects a wrong secret, a changed body, or a missing signature', () => {
    expect(verify(sign(body, { secret: 'other' }))).toBe(false);
    expect(verify(sign(body), { rawBody: 'command=%2Fother' })).toBe(false);
    expect(verify({})).toBe(false);
  });

  it('rejects requests older than five minutes, so they cannot be replayed', () => {
    const old = Math.floor(Date.now() / 1000) - 6 * 60;
    expect(verify(sign(body, { timestamp: old }))).toBe(false);
  });
});

describe('parseCheckInSubmission', () => {
  it('turns the form into a check-in', () => {
    expect(parseCheckInSubmission(submittedView({ mood: 7, stress: 4, reflection: ' Busy week ' }))).toEqual({
      checkIn: { moodScore: 7, stressLevel: 4, reflection: 'Busy week' },
    });
  });

  it('leaves out an empty reflection', () => {
    expect(parseCheckInSubmission(submittedView({ mood: 5, reflection: '   ' }))).toEqual({ checkIn: { moodScore: 5 } });
  });

  it('asks for a mood when none was picked', () => {
    expect(parseCheckInSubmission(submittedView({}))).toEqual({ errors: { mood: 'Please pick your mood' } });
  });

  it('rejects a value outside 1 to 10 even if someone edits the request', () => {
    expect(parseCheckInSubmission(submittedView({ mood: 7, stress: 42 })).errors).toHaveProperty('stress');
  });
});

describe('message layouts', () => {
  it('greets the person and offers a check-in button', () => {
    const message = checkInPromptMessage('Alex');
    expect(message.text).toMatch(/^Hi Alex/);
    expect(JSON.stringify(message.blocks)).toContain('open_checkin');
  });

  it('builds a form whose fields match what the parser reads', () => {
    const blockIds = checkInModal().blocks.map((b) => b.block_id);
    expect(blockIds).toEqual(['mood', 'energy', 'stress', 'workload', 'reflection']);
  });
});

describe('Slack routes', () => {
  let prisma;
  let slackClient;
  let app;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(async ({ where }) =>
          where.email === 'alex@pulse.test' ? { id: 'user_alex', email: 'alex@pulse.test', isActive: true, slackUserId: null } : null,
        ),
        update: jest.fn(async ({ where, data }) => ({ id: where.id, isActive: true, ...data })),
      },
      checkIn: { create: jest.fn(async ({ data }) => ({ id: 'c1', ...data })) },
    };
    slackClient = {
      views: { open: jest.fn(async () => ({ ok: true })) },
      users: {
        info: jest.fn(async ({ user }) => ({
          user: { id: user, team_id: 'T1', profile: { email: user === 'U_ALEX' ? 'Alex@Pulse.test' : 'stranger@else.where' } },
        })),
      },
    };
    app = createApp({
      prisma,
      authenticate: (req, res, next) => next(),
      allowedOrigins: [],
      logRequests: false,
      slack: { client: slackClient, signingSecret: SECRET },
    });
  });

  const post = (path, fields) => {
    const body = new URLSearchParams(fields).toString();
    return request(app)
      .post(`/api/slack/${path}`)
      .set({ 'Content-Type': 'application/x-www-form-urlencoded', ...sign(body) })
      .send(body);
  };
  const interaction = (payload) => post('interactions', { payload: JSON.stringify(payload) });

  it('rejects requests without a valid Slack signature', async () => {
    const res = await request(app)
      .post('/api/slack/commands')
      .set({ 'Content-Type': 'application/x-www-form-urlencoded', ...sign('other body') })
      .send('command=%2Fpulse');
    expect(res.status).toBe(401);
    expect(slackClient.views.open).not.toHaveBeenCalled();
  });

  it('opens the check-in form for /pulse', async () => {
    const res = await post('commands', { command: '/pulse', text: '', trigger_id: 'T123' });
    expect(res.status).toBe(200);
    expect(slackClient.views.open).toHaveBeenCalledWith({ trigger_id: 'T123', view: expect.objectContaining({ callback_id: 'pulse_checkin' }) });
  });

  it('answers /pulse help privately', async () => {
    const res = await post('commands', { command: '/pulse', text: 'help' });
    expect(res.body).toMatchObject({ response_type: 'ephemeral', text: expect.stringContaining('/pulse') });
  });

  it('opens the form from the button in the daily prompt', async () => {
    await interaction({ type: 'block_actions', trigger_id: 'T9', actions: [{ action_id: 'open_checkin' }] });
    expect(slackClient.views.open).toHaveBeenCalledWith(expect.objectContaining({ trigger_id: 'T9' }));
  });

  it('saves a submitted check-in, linking the Slack account by email', async () => {
    const res = await interaction({ type: 'view_submission', user: { id: 'U_ALEX' }, view: submittedView({ mood: 8, stress: 3 }) });

    expect(res.body).toMatchObject({ response_action: 'update' });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'user_alex' }, data: { slackUserId: 'U_ALEX', slackTeamId: 'T1' } });
    expect(prisma.checkIn.create).toHaveBeenCalledWith({
      data: { moodScore: 8, stressLevel: 3, userId: 'user_alex', submittedVia: 'slack' },
    });
  });

  it('shows form errors instead of saving an invalid check-in', async () => {
    const res = await interaction({ type: 'view_submission', user: { id: 'U_ALEX' }, view: submittedView({}) });
    expect(res.body).toEqual({ response_action: 'errors', errors: { mood: 'Please pick your mood' } });
    expect(prisma.checkIn.create).not.toHaveBeenCalled();
  });

  it('tells someone without a Pulse account instead of saving', async () => {
    const res = await interaction({ type: 'view_submission', user: { id: 'U_STRANGER' }, view: submittedView({ mood: 5 }) });
    expect(res.body.errors.mood).toMatch(/No Pulse account/);
    expect(prisma.checkIn.create).not.toHaveBeenCalled();
  });

  it('acknowledges other events without doing anything', async () => {
    const res = await interaction({ type: 'view_closed' });
    expect(res.status).toBe(200);
  });

  it('is not mounted when Slack is not configured', async () => {
    const plain = createApp({ prisma, authenticate: (req, res, next) => next(), allowedOrigins: [], logRequests: false });
    expect((await request(plain).post('/api/slack/commands')).status).toBe(404);
  });
});
