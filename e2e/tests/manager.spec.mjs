import { test, expect, USERS, signIn, expectNoAccessibilityViolations } from '../support/test.mjs';

test('a manager sees exact, anonymized numbers for their team', async ({ page }) => {
  await signIn(page, USERS.engManager);
  await page.goto('/manager');
  await expect(page.getByRole('heading', { name: 'Team well-being' })).toBeVisible();

  // Three people with moods 6, 7, 8 and stress 4, 5, 6 (see testFixtures.js).
  await expect(page.getByRole('group', { name: 'Team mood' }).getByText('7', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Team stress' }).getByText('5', { exact: true })).toBeVisible();
  await expect(page.getByText('3 of 5 people checked in')).toBeVisible();
  await expect(page.getByText('Monitoring')).toBeVisible();
  await expect(page.getByText('Review sprint scope')).toBeVisible();

  // Changing the period keeps working.
  await page.getByText('7 days', { exact: true }).click();
  await expect(page.getByText('3 of 5 people checked in')).toBeVisible();
  await expectNoAccessibilityViolations(page);
});

test('a small team stays hidden to protect privacy', async ({ page }) => {
  await signIn(page, USERS.mktManager);
  await page.goto('/manager');
  await expect(page.getByText('Hidden to protect privacy').first()).toBeVisible();
  // Marketing's real mood (2) and risk ("High risk") must never appear.
  await expect(page.getByText('High risk')).toHaveCount(0);
  await expect(page.getByText('Schedule 1:1s')).toHaveCount(0);
});
