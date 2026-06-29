import { test, expect } from '@playwright/test';
import { uid, registerAndLogin } from './helpers';

/**
 * Helper: register → onboard (create org + workspace) → land on projects page.
 * Returns the org and workspace slugs derived from the generated IDs.
 */
async function setupNewAccount(page: Parameters<typeof registerAndLogin>[0]) {
  const id = uid();
  const email = `e2e-${id}@test.devtaskhub.local`;
  await registerAndLogin(page, email, 'Password123!');
  await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

  const orgName = `E2E Org ${id}`;
  await page.getByPlaceholder(/acme corp/i).fill(orgName);
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByPlaceholder('Engineering', { exact: true }).fill('Engineering');
  await page.getByRole('button', { name: /finish setup/i }).click();
  await page.waitForURL(/\/projects$/, { timeout: 15_000 });
}

test.describe('Projects', () => {
  test('projects page shows empty state when there are no projects', async ({ page }) => {
    await setupNewAccount(page);
    await expect(page.getByText(/no projects yet/i)).toBeVisible({ timeout: 8_000 });
  });

  test('create a project via the modal', async ({ page }) => {
    await setupNewAccount(page);

    // Open create-project modal
    await page.getByRole('button', { name: /new project/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    const projectName = `Project ${uid()}`;
    await page.getByLabel(/project name/i).fill(projectName);
    // Key should be auto-populated
    await expect(page.getByLabel(/key/i)).not.toBeEmpty();

    await page.getByRole('button', { name: /create project/i }).click();

    // Modal should close and project should appear in the list
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5_000 });
    await expect(page.getByText(projectName).first()).toBeVisible({ timeout: 8_000 });
  });

  test('navigate to kanban board from project card', async ({ page }) => {
    await setupNewAccount(page);

    // Create a project first
    await page.getByRole('button', { name: /new project/i }).click();
    const projectName = `Board Project ${uid()}`;
    await page.getByLabel(/project name/i).fill(projectName);
    await page.getByRole('button', { name: /create project/i }).click();
    await expect(page.getByText(projectName).first()).toBeVisible({ timeout: 8_000 });

    // Click "Open board" or the project name link
    await page.getByRole('link', { name: /board/i }).first().click();
    await expect(page).toHaveURL(/\/board$/);
    await expect(page.getByText(/no tasks yet|todo/i)).toBeVisible({ timeout: 8_000 });
  });
});
