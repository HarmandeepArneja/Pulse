const { z } = require('zod');

const score = z.number().int().min(1).max(10);

// One definition of a valid check-in, shared by every way of submitting one
// (the website and Slack), so the rules can't drift apart.
const createCheckInSchema = z
  .object({
    moodScore: score,
    energyLevel: score.optional(),
    stressLevel: score.optional(),
    workloadLevel: score.optional(),
    reflection: z.string().trim().max(1000).optional(),
  })
  .strict(); // reject unknown fields such as userId, so callers can't spoof them

module.exports = { createCheckInSchema };
