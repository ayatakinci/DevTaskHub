import { test, expect } from '@playwright/test';
import { uid, registerAndLogin } from './helpers';

test.describe('Onboarding', () => {
  test('new user completes onboarding and lands on projects page', async ({ page }) => {
    const id = uid();
    const email = `e2e-${id}@test.devtaskhub.local`;

    await registerAndLogin(page, email, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    // Step 1 — create organization
    await expect(page.getByText(/organization/i).first()).toBeVisible();

    const orgName = `E2E Org ${id}`;
    await page.getByPlaceholder(/acme corp/i).fill(orgName);
    // Slug should be auto-populated
    await expect(page.getByPlaceholder(/acme-corp/i)).not.toBeEmpty();

    await page.getByRole('button', { name: /continue/i }).click();

    // Step 2 — create workspace
    await expect(page.getByText(/workspace/i).first()).toBeVisible();
    await page.getByPlaceholder('Engineering', { exact: true }).fill('Engineering');
    await page.getByRole('button', { name: /finish setup/i }).click();

    // Should land on the projects page
    await page.waitForURL(/\/projects$/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/projects$/);
  });

  test('onboarding step 1 validates empty name', async ({ page }) => {
    const id = uid();
    await registerAndLogin(page, `e2e-${id}@test.devtaskhub.local`, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    await page.getByRole('button', { name: /continue/i }).click();
    await expect(page.getByText(/at least 2 characters/i).first()).toBeVisible();
  });

  test('slug rejects uppercase and special characters', async ({ page }) => {
    const id = uid();
    await registerAndLogin(page, `e2e-${id}@test.devtaskhub.local`, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    await page.getByPlaceholder(/acme corp/i).fill('Test');
    const slugInput = page.getByPlaceholder(/acme-corp/i);
    await slugInput.fill('INVALID_SLUG!');
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page.getByText(/lowercase letters|only.*letters/i)).toBeVisible({ timeout: 3_000 });
  });

  test('slug cannot be shorter than 2 characters', async ({ page }) => {
    const id = uid();
    await registerAndLogin(page, `e2e-${id}@test.devtaskhub.local`, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    await page.getByPlaceholder(/acme corp/i).fill('AB');
    await page.getByPlaceholder(/acme-corp/i).fill('x');
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await expect(page.getByText(/at least 2 characters/i)).toBeVisible({ timeout: 3_000 });
  });

  test('step 1 auto-fills slug from org name', async ({ page }) => {
    const id = uid();
    await registerAndLogin(page, `e2e-${id}@test.devtaskhub.local`, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    await page.getByPlaceholder(/acme corp/i).fill('My Test Org');
    await expect(page.getByPlaceholder(/acme-corp/i)).toHaveValue(/my-test-org/, { timeout: 3_000 });
  });

  test('already onboarded user visiting / is redirected to their org, not onboarding', async ({ page }) => {
    const id = uid();
    await registerAndLogin(page, `e2e-${id}@test.devtaskhub.local`, 'Password123!');
    await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

    await page.getByPlaceholder(/acme corp/i).fill(`Org ${id}`);
    await page.getByRole('button', { name: /continue/i }).click();
    await page.getByPlaceholder('Engineering', { exact: true }).fill('Engineering');
    await page.getByRole('button', { name: /finish setup/i }).click();
    await page.waitForURL(/\/projects$/, { timeout: 15_000 });

    await page.goto('/');
    await expect(page).not.toHaveURL(/\/onboarding/, { timeout: 8_000 });
  });
});
