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
});
