const { z } = require('zod');

function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

// Validate configuration once, at startup. If a required variable is missing
// the server refuses to boot with a clear message, instead of failing later
// on the first request that happens to need it.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().optional(),
  // "test" swaps Clerk for a fake sign-in used by the end-to-end tests.
  AUTH_MODE: z.enum(['clerk', 'test']).default('clerk'),
  CLERK_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  // Comma-separated list so preview deployments can be allowed too.
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  // Smallest group whose aggregated data may be shown (see analyticsService).
  MIN_GROUP_SIZE: z.coerce.number().int().min(3).default(3),
  // Slack is optional: without it, Pulse works on the web only.
  SLACK_BOT_TOKEN: z.string().startsWith('xoxb-', 'must be a bot token (starts with xoxb-)').optional(),
  SLACK_SIGNING_SECRET: z.string().optional(),
  // Shared secret Vercel Cron sends when it calls the daily job.
  CRON_SECRET: z.string().min(16, 'must be at least 16 characters').optional(),
  // Decides what "today" means for check-in prompts, e.g. America/Toronto.
  CHECKIN_TIMEZONE: z
    .string()
    .default('UTC')
    .refine(isValidTimeZone, 'must be an IANA time zone such as America/Toronto'),
})
  // Presence checks live here (not on the fields) so one run reports every
  // missing variable together, instead of stopping at the first.
  .superRefine((env, ctx) => {
    if (!env.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'required' });
    }
    if (env.AUTH_MODE === 'clerk') {
      for (const key of ['CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY']) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'required when AUTH_MODE is clerk' });
      }
    }
    // Half a Slack setup fails in confusing ways, so require both or neither.
    if (Boolean(env.SLACK_BOT_TOKEN) !== Boolean(env.SLACK_SIGNING_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: [env.SLACK_BOT_TOKEN ? 'SLACK_SIGNING_SECRET' : 'SLACK_BOT_TOKEN'],
        message: 'set both SLACK_BOT_TOKEN and SLACK_SIGNING_SECRET, or neither',
      });
    }
    if (env.NODE_ENV === 'production' && !env.CRON_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['CRON_SECRET'], message: 'required in production' });
    }
    // Test sign-in lets anyone act as any user. It must never reach production.
    if (env.AUTH_MODE === 'test' && env.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['AUTH_MODE'], message: 'test auth is not allowed in production' });
    }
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
    slackEnabled: Boolean(result.data.SLACK_BOT_TOKEN),
  };
}

module.exports = { loadEnv };
