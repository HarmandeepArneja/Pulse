const { clerkMiddleware, getAuth, clerkClient } = require('@clerk/express');
const { HttpError } = require('../lib/httpError');
const { findOrCreateUserFromClerk } = require('../services/userService');

// Clerk proves who the caller is. Our own database decides what they are
// allowed to do (their role), so roles can't be edited from the browser.
function clerkAuth({ prisma }) {
  const loadUser = async (req, res, next) => {
    const { userId } = getAuth(req);
    if (!userId) {
      throw new HttpError(401, 'You need to sign in');
    }
    req.user = await findOrCreateUserFromClerk(prisma, userId, (id) =>
      clerkClient.users.getUser(id),
    );
    next();
  };

  return [clerkMiddleware(), loadUser];
}

// FOR AUTOMATED TESTS ONLY. Treats the bearer token as the email of an
// existing user, so end-to-end tests can sign in as anyone without a Clerk
// account. loadEnv() refuses to start the server in this mode in production.
function testAuth({ prisma }) {
  return async (req, res, next) => {
    const email = req.get('authorization')?.replace(/^Bearer /, '').toLowerCase();
    const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
    if (!user || !user.isActive) {
      throw new HttpError(401, 'You need to sign in');
    }
    req.user = user;
    next();
  };
}

// Higher roles inherit everything lower roles can do.
const ROLE_RANK = { EMPLOYEE: 0, MANAGER: 1, ADMIN: 2 };

function requireRole(minimumRole) {
  return (req, res, next) => {
    if (ROLE_RANK[req.user.role] < ROLE_RANK[minimumRole]) {
      throw new HttpError(403, 'You do not have access to this resource');
    }
    next();
  };
}

module.exports = { clerkAuth, testAuth, requireRole, ROLE_RANK };
