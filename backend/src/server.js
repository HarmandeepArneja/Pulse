require('dotenv').config();
const { loadEnv } = require('./config/env');
const { prisma } = require('./lib/prisma');
const { clerkAuth } = require('./middleware/auth');
const { createApp } = require('./app');

const env = loadEnv();

const app = createApp({
  prisma,
  authenticate: clerkAuth({ prisma }),
  allowedOrigins: env.allowedOrigins,
  logRequests: env.NODE_ENV !== 'test',
  minGroupSize: env.MIN_GROUP_SIZE,
});

const server = app.listen(env.PORT, () => {
  console.log(`Pulse API listening on port ${env.PORT}`);
});

// Hosting platforms send SIGTERM before replacing an instance. Finish
// in-flight requests and close database connections instead of dropping them.
function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
