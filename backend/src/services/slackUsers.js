// Linking Slack accounts to Pulse accounts.
//
// People sign in to Pulse with Clerk and to Slack separately. The shared key
// is their work email: Slack verifies it, and so does Clerk. We store the
// Slack user id on first match so later lookups don't need another API call.

const normalizeEmail = (email) => email?.trim().toLowerCase();

// Finds the Pulse user behind a Slack user id, linking them on first use.
// Returns null when there is no active Pulse account with that email.
async function findUserForSlack(prisma, slackClient, slackUserId) {
  const linked = await prisma.user.findUnique({ where: { slackUserId } });
  if (linked) return linked.isActive ? linked : null;

  const { user: slackUser } = await slackClient.users.info({ user: slackUserId });
  const email = normalizeEmail(slackUser?.profile?.email);
  if (!email) return null;

  const user = await prisma.user.findUnique({ where: { email } });
  // Never move a link that already points at a different Slack account.
  if (!user || !user.isActive || user.slackUserId) return null;

  return prisma.user.update({ where: { id: user.id }, data: { slackUserId, slackTeamId: slackUser.team_id ?? null } });
}

// Links every Slack workspace member whose email matches a Pulse user that
// isn't linked yet. Runs in the daily job so prompts reach new joiners.
async function syncSlackUsers(prisma, slackClient) {
  const members = [];
  let cursor;
  do {
    const page = await slackClient.users.list({ limit: 200, cursor });
    members.push(...(page.members ?? []));
    cursor = page.response_metadata?.next_cursor || undefined;
  } while (cursor);

  const alreadyLinked = new Set(
    (await prisma.user.findMany({ where: { slackUserId: { not: null } }, select: { slackUserId: true } })).map((u) => u.slackUserId),
  );

  let linked = 0;
  for (const member of members) {
    const email = normalizeEmail(member.profile?.email);
    if (member.deleted || member.is_bot || !email || alreadyLinked.has(member.id)) continue;
    const { count } = await prisma.user.updateMany({
      where: { email, slackUserId: null },
      data: { slackUserId: member.id, slackTeamId: member.team_id ?? null },
    });
    linked += count;
  }
  return { linked };
}

module.exports = { findUserForSlack, syncSlackUsers };
