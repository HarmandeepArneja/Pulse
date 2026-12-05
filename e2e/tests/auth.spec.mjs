import { test, expect, USERS, signIn } from '../support/test.mjs';

test('signed-out visitors are sent to the login page', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Welcome to Pulse' })).toBeVisible();
});

test('signing in lands on the dashboard, and signing out returns to login', async ({ page }) => {
  await signIn(page, USERS.eng1);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Hi Alex' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('employees only see their own pages', async ({ page, isMobile }) => {
  await signIn(page, USERS.eng1);
  const nav = page.getByRole('navigation', { name: isMobile ? 'Main (mobile)' : 'Main', exact: true });
  await expect(nav.getByRole('link', { name: 'My well-being' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'My team' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Company' })).toHaveCount(0);

  // Typing the URL directly doesn't get around it either.
  await page.goto('/company');
  await expect(page).toHaveURL(/\/dashboard/);
});
