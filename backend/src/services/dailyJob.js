const { scoreAllTeams } = require('./riskScoring');
const { syncSlackUsers } = require('./slackUsers');
const { checkInPromptMessage } = require('../slack/messages');

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_CHECKIN_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

// "Today" depends on where the team is: 1 AM Tuesday in Toronto is still
// Monday evening in Vancouver. These helpers answer in a given time zone.
const localDate = (date, timeZone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const localWeekday = (date, timeZone) =>
  new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' }).format(date).toLowerCase();

// Who should get a check-in prompt today: active, linked to Slack, in an
// organisation with check-ins switched on for today, and not checked in yet.
async function findUsersToPrompt(prisma, { now, timeZone }) {
  const today = localDate(now, timeZone);
  const weekday = localWeekday(now, timeZone);

  const users = await prisma.user.findMany({
    where: { isActive: true, slackUserId: { not: null } },
    select: {
      id: true,
      firstName: true,
      slackUserId: true,
      team: { select: { organization: { select: { settings: { select: { checkInEnabled: true, checkInDays: true } } } } } },
      // Two days back is enough to cover "today" in any time zone.
      checkIns: { where: { submittedAt: { gte: new Date(now.getTime() - 2 * DAY_MS) } }, select: { submittedAt: true } },
    },
  });

  return users.filter((user) => {
    const settings = user.team?.organization?.settings;
    if (settings && !settings.checkInEnabled) return false;
    if (!(settings?.checkInDays ?? DEFAULT_CHECKIN_DAYS).includes(weekday)) return false;
    return !user.checkIns.some((c) => localDate(c.submittedAt, timeZone) === today);
  });
}

async function sendCheckInPrompts(prisma, slackClient, options) {
  const users = await findUsersToPrompt(prisma, options);
  const result = { sent: 0, failed: 0 };
  for (const user of users) {
    try {
      // Posting to a user id sends a direct message from the Pulse app.
      await slackClient.chat.postMessage({ channel: user.slackUserId, ...checkInPromptMessage(user.firstName) });
      result.sent += 1;
    } catch (error) {
      // One person who left Slack must not stop everyone else's prompt.
      console.error(`Could not send a check-in prompt to user ${user.id}: ${error.message}`);
      result.failed += 1;
    }
  }
  return result;
}

// Runs once a day (Vercel Cron calls GET /api/cron/daily). Scoring always
// runs; the Slack steps only run when Slack is configured.
async function runDailyJob({ prisma, slackClient, minGroupSize, timeZone, now = new Date() }) {
  const scores = await scoreAllTeams(prisma, { minGroupSize, now });
  if (!slackClient) return { scores, slack: 'not configured' };

  const sync = await syncSlackUsers(prisma, slackClient);
  const prompts = await sendCheckInPrompts(prisma, slackClient, { now, timeZone });
  return { scores, slack: { linkedUsers: sync.linked, prompts } };
}

module.exports = { runDailyJob, findUsersToPrompt, localDate, localWeekday };
