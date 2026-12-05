-- Runs once, the first time the Postgres container starts with an empty
-- volume. Creates the throwaway databases the automated tests use, so they
-- never touch the "pulse" development database.
CREATE DATABASE pulse_test OWNER pulse_user;
CREATE DATABASE pulse_e2e OWNER pulse_user;
