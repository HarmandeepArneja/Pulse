const express = require('express');
const { meRouter } = require('./me');
const { checkinsRouter } = require('./checkins');
const { analyticsRouter } = require('./analytics');
const { notImplementedRouter } = require('./notImplemented');
const { slackRouter } = require('./slack');
const { cronRouter } = require('./cron');
const { runDailyJob } = require('../services/dailyJob');
const { requireRole } = require('../middleware/auth');

function apiRouter({ prisma, authenticate, minGroupSize, slack, cronSecret, timeZone }) {
  const router = express.Router();

  router.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Slack and the scheduler can't sign in with Clerk, so these routes come
  // before `authenticate` and prove who is calling in their own way: a Slack
  // request signature, or the shared cron secret.
  if (slack) {
    router.use('/slack', slackRouter({ prisma, slackClient: slack.client, signingSecret: slack.signingSecret }));
  }
  router.use(
    '/cron',
    cronRouter({
      cronSecret,
      runDailyJob: () => runDailyJob({ prisma, slackClient: slack?.client, minGroupSize, timeZone }),
    }),
  );

  // Everything below this line requires a signed-in user.
  router.use(authenticate);

  router.use('/me', meRouter());
  router.use('/checkins', checkinsRouter({ prisma }));
  router.use('/analytics', requireRole('MANAGER'), analyticsRouter({ prisma, minGroupSize }));
  router.use('/integrations', requireRole('ADMIN'), notImplementedRouter('Integrations'));
  router.use('/email', requireRole('ADMIN'), notImplementedRouter('Email digests'));

  return router;
}

module.exports = { apiRouter };
