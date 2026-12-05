import { test, expect, USERS, signIn, expectNoAccessibilityViolations } from '../support/test.mjs';

test('an admin sees every team, with small teams hidden', async ({ page }) => {
  await signIn(page, USERS.admin);
  await page.goto('/company');
  await expect(page.getByRole('heading', { name: 'Company overview' })).toBeVisible();

  const rows = page.getByRole('table').getByRole('row');
  // Header row plus three teams; the visible team sorts first.
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText('Engineering');
  await expect(rows.nth(1)).toContainText('Monitoring');
  await expect(page.getByRole('row', { name: /Marketing/ })).toContainText('Hidden: fewer than 3 people responded');
  await expect(page.getByRole('row', { name: /Sales/ })).toContainText('0%');
  await expectNoAccessibilityViolations(page);
});
