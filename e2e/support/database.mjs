import { createRequire } from 'node:module';
import { PrismaClient } from '@prisma/client';

const require = createRequire(import.meta.url);
const fixtures = require('../../prisma/testFixtures.js');

export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://pulse_user:pulse_password@localhost:5432/pulse_e2e';

// The tests wipe this database before every test. Refuse anything that isn't
// clearly a throwaway test database, so a typo can't erase real data.
const databaseName = new URL(DATABASE_URL).pathname.slice(1);
if (!/(_e2e|_test)$/.test(databaseName)) {
  throw new Error(`Refusing to run end-to-end tests against "${databaseName}". Use a database whose name ends in _e2e or _test.`);
}

export const { USERS } = fixtures;

let prisma;
export async function resetAndSeed() {
  prisma ??= new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
  return fixtures.seedTestData(prisma);
}

export async function disconnect() {
  await prisma?.$disconnect();
}
