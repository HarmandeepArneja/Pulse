// Integration tests need a real Postgres database (DATABASE_URL). They wipe
// it before every test, so never point this at a database you care about.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/integration/**/*.int.test.js'],
  // Tests share one database, so run them one at a time.
  maxWorkers: 1,
  setupFiles: ['<rootDir>/tests/integration/guard.js'],
};
