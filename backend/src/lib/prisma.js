const { PrismaClient } = require('@prisma/client');

// One shared client for the whole process. Each PrismaClient opens its own
// connection pool, so creating one per file quickly exhausts the database's
// connection limit.
const prisma = new PrismaClient();

module.exports = { prisma };
