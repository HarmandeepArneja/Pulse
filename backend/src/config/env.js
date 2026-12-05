const { z } = require('zod');

// Validate configuration once, at startup. If a required variable is missing
// the server refuses to boot with a clear message, instead of failing later
// on the first request that happens to need it.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  CLERK_PUBLISHABLE_KEY: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  // Comma-separated list so preview deployments can be allowed too.
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  // Smallest group whose aggregated data may be shown (see analyticsService).
  MIN_GROUP_SIZE: z.coerce.number().int().min(3).default(3),
});

function loadEnv(source = process.env) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return {
    ...result.data,
    allowedOrigins: result.data.FRONTEND_URL.split(',').map((url) => url.trim()),
  };
}

module.exports = { loadEnv };
