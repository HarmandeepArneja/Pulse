const express = require('express');
const { meRouter } = require('./me');
const { checkinsRouter } = require('./checkins');
const { analyticsRouter } = require('./analytics');
const { notImplementedRouter } = require('./notImplemented');
const { requireRole } = require('../middleware/auth');

function apiRouter({ prisma, authenticate, minGroupSize }) {
  const router = express.Router();

  router.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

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
