import { Page } from '@playwright/test';

/** Unique suffix so parallel tests never collide on slugs/emails */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export async function registerAndLogin(
  page: Page,
  email: string,
  password: string,
  firstName = 'Test',
  lastName = 'User',
) {
  await page.goto('/auth/register');
  await page.getByLabel(/first name/i).fill(firstName);
  await page.getByLabel(/last name/i).fill(lastName);
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/^password$/i).fill(password);
  await page.getByRole('button', { name: /create account/i }).click();
  // Should land on onboarding or dashboard after registration
  await page.waitForURL(/(onboarding|dashboard|\/)/, { timeout: 10_000 });
}

export async function login(page: Page, email: string, password: string) {
  await page.goto('/auth/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/(onboarding|dashboard|\/)/, { timeout: 10_000 });
}
