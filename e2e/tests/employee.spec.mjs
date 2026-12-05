import { test, expect, USERS, signIn, expectNoAccessibilityViolations } from '../support/test.mjs';

test('shows the employee’s own stats from their history', async ({ page }) => {
  await signIn(page, USERS.eng1);
  // Alex checked in 5 times with a mood of 6 and stress of 4 (see testFixtures.js).
  await expect(page.getByRole('group', { name: 'Average mood (14 days)' }).getByText('6', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Check-ins (14 days)' }).getByText('5', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show as table' })).toBeVisible();
});

test('a new employee can submit a check-in and it is saved', async ({ page }) => {
  await signIn(page, USERS.newbie);
  await expect(page.getByText('No check-ins yet')).toBeVisible();

  const save = page.getByRole('button', { name: 'Save check-in' });
  await expect(save).toBeDisabled();

  await page.getByRole('group', { name: /how are you feeling today/i }).getByText('8', { exact: true }).click();
  await page.getByRole('group', { name: /stress/i }).getByText('3', { exact: true }).click();
  await page.getByLabel(/anything on your mind/i).fill('Settling in well');
  await save.click();

  await expect(page.getByText('Check-in saved')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Check-in streak' }).getByText('1 day', { exact: true })).toBeVisible();

  // Still there after a full reload: it really reached the database.
  await page.reload();
  await expect(page.getByRole('group', { name: 'Check-ins (14 days)' }).getByText('1', { exact: true })).toBeVisible();
  await expect(page.getByText('No check-ins yet')).toHaveCount(0);
});

test('the employee dashboard has no accessibility violations', async ({ page }) => {
  await signIn(page, USERS.eng1);
  await expect(page.getByRole('heading', { name: 'Mood and stress' })).toBeVisible();
  await expectNoAccessibilityViolations(page);
});
