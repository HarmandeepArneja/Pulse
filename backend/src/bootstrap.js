const { WebClient } = require('@slack/web-api');
const { prisma } = require('./lib/prisma');
const { clerkAuth, testAuth } = require('./middleware/auth');
const { createApp } = require('./app');

// Builds the real app from validated settings. Shared by the long-running
// server (server.js, for local development) and the Vercel function
// (api/index.js), so both run exactly the same app.
function buildApp(env) {
  if (env.AUTH_MODE === 'test') {
    console.warn('WARNING: AUTH_MODE=test. Anyone can sign in as any user. Never use this outside automated tests.');
  }

  return createApp({
    prisma,
    authenticate: env.AUTH_MODE === 'test' ? testAuth({ prisma }) : clerkAuth({ prisma }),
    allowedOrigins: env.allowedOrigins,
    logRequests: env.NODE_ENV !== 'test',
    minGroupSize: env.MIN_GROUP_SIZE,
    slack: env.slackEnabled
      ? { client: new WebClient(env.SLACK_BOT_TOKEN), signingSecret: env.SLACK_SIGNING_SECRET }
      : null,
    cronSecret: env.CRON_SECRET,
    timeZone: env.CHECKIN_TIMEZONE,
  });
}

module.exports = { buildApp };
