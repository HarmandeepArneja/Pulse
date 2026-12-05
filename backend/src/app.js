const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { apiRouter } = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { DEFAULT_MIN_GROUP_SIZE } = require('./services/analyticsService');

// Builds the Express app without starting it. Its dependencies (database,
// authentication) are passed in, so tests can supply fakes and exercise the
// real routes without a database or Clerk account.
function createApp({
  prisma,
  authenticate,
  allowedOrigins,
  logRequests = true,
  minGroupSize = DEFAULT_MIN_GROUP_SIZE,
  slack = null, // { client, signingSecret } when Slack is configured
  cronSecret,
  timeZone = 'UTC',
}) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '100kb' }));
  if (logRequests) app.use(morgan('dev'));

  app.use('/api', apiRouter({ prisma, authenticate, minGroupSize, slack, cronSecret, timeZone }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
