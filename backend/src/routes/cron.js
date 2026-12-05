const crypto = require('node:crypto');
const express = require('express');
const { HttpError } = require('../lib/httpError');

// Compares two secrets in constant time. Hashing first gives both sides the
// same length, which timingSafeEqual requires.
function secretsMatch(given, expected) {
  const hash = (value) => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(hash(given), hash(expected));
}

// Scheduled jobs. Vercel Cron calls these with "Authorization: Bearer
// <CRON_SECRET>", so nobody else can trigger them.
// https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs
function cronRouter({ cronSecret, runDailyJob }) {
  const router = express.Router();

  router.use((req, res, next) => {
    const given = req.get('authorization') ?? '';
    if (!cronSecret || !secretsMatch(given, `Bearer ${cronSecret}`)) {
      throw new HttpError(401, 'Not allowed');
    }
    next();
  });

  router.get('/daily', async (req, res) => {
    const summary = await runDailyJob();
    console.log('Daily job finished', JSON.stringify(summary));
    res.json(summary);
  });

  return router;
}

module.exports = { cronRouter };
