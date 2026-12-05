// Vercel entry point. Every request to /api/* is routed here (see
// vercel.json) and handled by the same Express app the local server runs.
// Settings come from the Vercel project's environment variables.
const { loadEnv } = require('../backend/src/config/env');
const { buildApp } = require('../backend/src/bootstrap');

module.exports = buildApp(loadEnv());
