const { loadEnv } = require('../src/config/env');

const valid = {
  DATABASE_URL: 'postgresql://localhost/pulse',
  CLERK_PUBLISHABLE_KEY: 'pk_test_x',
  CLERK_SECRET_KEY: 'sk_test_x',
};

describe('loadEnv', () => {
  it('applies defaults and splits allowed origins', () => {
    const env = loadEnv({ ...valid, FRONTEND_URL: 'https://a.app, https://b.app' });
    expect(env.PORT).toBe(3001);
    expect(env.allowedOrigins).toEqual(['https://a.app', 'https://b.app']);
  });

  it('names every missing variable', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL[\s\S]*CLERK_PUBLISHABLE_KEY[\s\S]*CLERK_SECRET_KEY/);
  });

  it('does not need Clerk keys in test auth mode', () => {
    expect(loadEnv({ DATABASE_URL: valid.DATABASE_URL, AUTH_MODE: 'test' }).AUTH_MODE).toBe('test');
  });

  it('refuses test auth in production', () => {
    expect(() => loadEnv({ ...valid, AUTH_MODE: 'test', NODE_ENV: 'production' })).toThrow(/not allowed in production/);
  });
});

describe('loadEnv: Slack and scheduling', () => {
  it('turns Slack on only when both Slack values are set', () => {
    expect(loadEnv(valid).slackEnabled).toBe(false);
    expect(loadEnv({ ...valid, SLACK_BOT_TOKEN: 'xoxb-1', SLACK_SIGNING_SECRET: 's' }).slackEnabled).toBe(true);
    expect(() => loadEnv({ ...valid, SLACK_BOT_TOKEN: 'xoxb-1' })).toThrow(/SLACK_SIGNING_SECRET/);
  });

  it('rejects a Slack token that is not a bot token', () => {
    expect(() => loadEnv({ ...valid, SLACK_BOT_TOKEN: 'xapp-1', SLACK_SIGNING_SECRET: 's' })).toThrow(/xoxb-/);
  });

  it('requires a cron secret in production', () => {
    expect(() => loadEnv({ ...valid, NODE_ENV: 'production' })).toThrow(/CRON_SECRET/);
    expect(loadEnv({ ...valid, NODE_ENV: 'production', CRON_SECRET: 'x'.repeat(32) }).NODE_ENV).toBe('production');
  });

  it('checks the time zone name', () => {
    expect(loadEnv(valid).CHECKIN_TIMEZONE).toBe('UTC');
    expect(loadEnv({ ...valid, CHECKIN_TIMEZONE: 'America/Toronto' }).CHECKIN_TIMEZONE).toBe('America/Toronto');
    expect(() => loadEnv({ ...valid, CHECKIN_TIMEZONE: 'Mars/Olympus' })).toThrow(/IANA/);
  });
});
