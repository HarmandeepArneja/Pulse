const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { createCheckIn, listCheckIns } = require('../services/checkinService');

const score = z.number().int().min(1).max(10);

const createCheckInSchema = z
  .object({
    moodScore: score,
    energyLevel: score.optional(),
    stressLevel: score.optional(),
    workloadLevel: score.optional(),
    reflection: z.string().trim().max(1000).optional(),
  })
  .strict(); // reject unknown fields such as userId, so callers can't spoof them

const listCheckInsSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

function checkinsRouter({ prisma }) {
  const router = express.Router();

  // A user can only ever read and write their own check-ins: the user id
  // always comes from the verified session, never from the request.
  router.get('/', validate('query', listCheckInsSchema), async (req, res) => {
    const checkIns = await listCheckIns(prisma, req.user.id, req.valid.query);
    res.json({ checkIns });
  });

  router.post('/', validate('body', createCheckInSchema), async (req, res) => {
    const checkIn = await createCheckIn(prisma, req.user.id, req.valid.body);
    res.status(201).json({ checkIn });
  });

  return router;
}

module.exports = { checkinsRouter, createCheckInSchema };
