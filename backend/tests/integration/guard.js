// Integration tests wipe the database. Refuse to run unless DATABASE_URL
// clearly points at a throwaway test database.
const url = process.env.DATABASE_URL;
const name = url ? new URL(url).pathname.slice(1) : '';
if (!/(_test|_e2e)$/.test(name)) {
  throw new Error(`Refusing to run integration tests against "${name || '(no DATABASE_URL)'}". Use a database whose name ends in _test.`);
}
