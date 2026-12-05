require('dotenv').config();
const { loadEnv } = require('./config/env');
const { prisma } = require('./lib/prisma');
const { buildApp } = require('./bootstrap');

// Long-running server for local development. In production on Vercel the
// same app runs as a function instead (see api/index.js at the repo root).
const env = loadEnv();
const app = buildApp(env);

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
