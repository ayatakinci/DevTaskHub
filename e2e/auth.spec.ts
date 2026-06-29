import { test, expect } from '@playwright/test';
import { uid, registerAndLogin, login } from './helpers';

test.describe('Authentication', () => {
  test('landing page shows sign-in and get-started links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /sign in/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /get started/i })).toBeVisible();
  });

  test('unauthenticated user is redirected to login', async ({ page }) => {
    await page.goto('/some-org/some-workspace/projects');
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('register a new user', async ({ page }) => {
    const id = uid();
    const email = `e2e-${id}@test.devtaskhub.local`;

    await page.goto('/auth/register');
    await page.getByLabel(/first name/i).fill('Alice');
    await page.getByLabel(/last name/i).fill('E2E');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    // New user with no orgs should land on /onboarding
    await expect(page).toHaveURL(/\/(onboarding|auth\/login)/, { timeout: 10_000 });
  });

  test('login with valid credentials redirects away from login page', async ({ page }) => {
    const id = uid();
    const email = `e2e-${id}@test.devtaskhub.local`;
    const password = 'Password123!';

    // Register first
    await registerAndLogin(page, email, password);

    // Log out via localStorage clear (fastest way in E2E without UI logout)
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // Now log in
    await login(page, email, password);
    await expect(page).not.toHaveURL(/\/auth\/login/);
  });

  test('login with wrong password shows error', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByLabel(/email/i).fill('nobody@nowhere.invalid');
    await page.getByLabel(/password/i).fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(
      page.getByText(/invalid.*password|invalid credentials|incorrect|not found/i),
    ).toBeVisible({ timeout: 6_000 });
  });
});
