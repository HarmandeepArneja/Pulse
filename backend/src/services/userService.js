// Returns our database user for a Clerk user, creating it on first sign-in.
// If someone was added ahead of time (for example by an admin or the seed
// script) we link their Clerk account by email instead of creating a duplicate.
async function findOrCreateUserFromClerk(prisma, clerkId, fetchClerkUser) {
  const existing = await prisma.user.findUnique({ where: { clerkId } });
  if (existing) return existing;

  const clerkUser = await fetchClerkUser(clerkId);
  const primaryEmail = clerkUser.emailAddresses.find(
    (address) => address.id === clerkUser.primaryEmailAddressId,
  );
  const email = (primaryEmail ?? clerkUser.emailAddresses[0]).emailAddress.toLowerCase();

  return prisma.user.upsert({
    where: { email },
    update: { clerkId },
    create: {
      clerkId,
      email,
      firstName: clerkUser.firstName ?? '',
      lastName: clerkUser.lastName ?? '',
      avatar: clerkUser.imageUrl,
    },
  });
}

function toPublicUser(user) {
  const { id, email, firstName, lastName, avatar, role, teamId } = user;
  return { id, email, firstName, lastName, avatar, role, teamId };
}

module.exports = { findOrCreateUserFromClerk, toPublicUser };
