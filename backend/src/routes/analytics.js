const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const {
  listVisibleTeams,
  getTeamAnalytics,
  getCompanyOverview,
} = require('../services/analyticsService');

const periodSchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(30),
});
const teamParamsSchema = z.object({ teamId: z.string().min(1).max(64) });

// Mounted behind requireRole('MANAGER'); admin-only routes add their own check.
function analyticsRouter({ prisma, minGroupSize }) {
  const router = express.Router();

  router.get('/teams', async (req, res) => {
    res.json({ teams: await listVisibleTeams(prisma, req.user) });
  });

  router.get(
    '/teams/:teamId',
    validate('params', teamParamsSchema),
    validate('query', periodSchema),
    async (req, res) => {
      const analytics = await getTeamAnalytics(prisma, req.user, req.valid.params.teamId, {
        days: req.valid.query.days,
        minGroupSize,
      });
      res.json(analytics);
    },
  );

  router.get('/company', requireRole('ADMIN'), validate('query', periodSchema), async (req, res) => {
    const teams = await getCompanyOverview(prisma, { days: req.valid.query.days, minGroupSize });
    res.json({ days: req.valid.query.days, minGroupSize, teams });
  });

  return router;
}

module.exports = { analyticsRouter };
