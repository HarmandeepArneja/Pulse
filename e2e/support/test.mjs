import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { resetAndSeed, USERS } from './database.mjs';

// Every test starts from the same known data, so tests can't affect each other.
export const test = base.extend({
  seeded: [
    async ({}, use) => {
      await use(await resetAndSeed());
    },
    { auto: true },
  ],
});

export { expect, USERS };

// Signs in through the login page, the way a person would.
export async function signIn(page, user) {
  await page.goto('/login');
  await page.getByLabel('Test user email').fill(user.email);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

// Fails the test if axe finds accessibility problems on the current page.
export async function expectNoAccessibilityViolations(page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
