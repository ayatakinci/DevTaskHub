import { test, expect } from '@playwright/test';
import { uid, registerAndLogin } from './helpers';

async function setupWithProject(page: Parameters<typeof registerAndLogin>[0]) {
  const id = uid();
  const email = `e2e-${id}@test.devtaskhub.local`;
  await registerAndLogin(page, email, 'Password123!');
  await page.waitForURL(/\/onboarding/, { timeout: 10_000 });

  await page.getByPlaceholder(/acme corp/i).fill(`Org ${id}`);
  await page.getByRole('button', { name: /continue/i }).click();
  await page.getByPlaceholder('Engineering', { exact: true }).fill('Engineering');
  await page.getByRole('button', { name: /finish setup/i }).click();
  await page.waitForURL(/\/projects$/, { timeout: 15_000 });

  // Create project
  await page.getByRole('button', { name: /new project/i }).click();
  const projectName = `Project ${id}`;
  await page.getByLabel(/project name/i).fill(projectName);
  await page.getByRole('button', { name: /create project/i }).click();
  await page.waitForURL(/\/board$/, { timeout: 10_000 });

  return { projectName };
}

test.describe('Kanban Board — tasks', () => {
  test('empty board shows all 6 columns with Add task buttons', async ({ page }) => {
    await setupWithProject(page);

    // All 6 columns must be present
    for (const label of ['Backlog', 'To Do', 'In Progress', 'In Review', 'Done', 'Cancelled']) {
      await expect(page.getByRole('heading', { name: label })).toBeVisible({ timeout: 8_000 });
    }

    // Each column has an Add task affordance
    const addButtons = page.getByRole('button', { name: /add task/i });
    await expect(addButtons.first()).toBeVisible();
  });

  test('create a task via inline form in Backlog column', async ({ page }) => {
    await setupWithProject(page);

    const taskTitle = `Task ${uid()}`;

    // Click the + in the Backlog column header
    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(taskTitle);
    await page.keyboard.press('Enter');

    await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 8_000 });
  });

  test('create tasks in multiple columns', async ({ page }) => {
    await setupWithProject(page);

    const backlogTask = `Backlog ${uid()}`;
    const todoTask = `Todo ${uid()}`;

    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(backlogTask);
    await page.keyboard.press('Enter');
    await expect(page.getByText(backlogTask)).toBeVisible({ timeout: 6_000 });

    await page.getByRole('button', { name: /add task to to do/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(todoTask);
    await page.keyboard.press('Enter');
    await expect(page.getByText(todoTask)).toBeVisible({ timeout: 6_000 });
  });

  test('task count badge updates after adding a task', async ({ page }) => {
    await setupWithProject(page);

    // Initial count shows 0 tasks
    await expect(page.getByText('0 tasks')).toBeVisible({ timeout: 6_000 });

    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(`Task ${uid()}`);
    await page.keyboard.press('Enter');

    await expect(page.getByText('1 tasks')).toBeVisible({ timeout: 6_000 });
  });

  test('cancel task creation with Escape key', async ({ page }) => {
    await setupWithProject(page);

    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await expect(page.getByPlaceholder(/task title/i)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByPlaceholder(/task title/i)).not.toBeVisible({ timeout: 3_000 });
  });

  test('filter tasks by title with search box', async ({ page }) => {
    await setupWithProject(page);

    const taskA = `Alpha ${uid()}`;
    const taskB = `Beta ${uid()}`;

    // Create two tasks
    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(taskA);
    await page.keyboard.press('Enter');
    await expect(page.getByText(taskA)).toBeVisible({ timeout: 6_000 });

    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(taskB);
    await page.keyboard.press('Enter');
    await expect(page.getByText(taskB)).toBeVisible({ timeout: 6_000 });

    // Filter to only Alpha
    await page.getByPlaceholder(/filter tasks/i).fill('Alpha');
    await expect(page.getByText(taskA)).toBeVisible();
    await expect(page.getByText(taskB)).not.toBeVisible();

    // Clear filter
    await page.getByPlaceholder(/filter tasks/i).clear();
    await expect(page.getByText(taskB)).toBeVisible({ timeout: 4_000 });
  });

  test('search with no match shows "no tasks match" empty state', async ({ page }) => {
    await setupWithProject(page);

    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(`Task ${uid()}`);
    await page.keyboard.press('Enter');
    await expect(page.getByText('1 tasks')).toBeVisible({ timeout: 6_000 });

    await page.getByPlaceholder(/filter tasks/i).fill('xyznosuchmatch99');
    await expect(page.getByText(/no tasks (found|match)/i)).toBeVisible({ timeout: 4_000 });
  });

  test('open task detail sheet by clicking a card', async ({ page }) => {
    await setupWithProject(page);

    const taskTitle = `Detail Task ${uid()}`;
    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(taskTitle);
    await page.keyboard.press('Enter');
    await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 6_000 });

    // Click the task card
    await page.getByText(taskTitle).click();

    // Detail sheet should appear (slide-over panel)
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5_000 });
  });

  test('task detail sheet closes on dismiss', async ({ page }) => {
    await setupWithProject(page);

    const taskTitle = `Sheet Task ${uid()}`;
    await page.getByRole('button', { name: /add task to backlog/i }).first().click();
    await page.getByPlaceholder(/task title/i).fill(taskTitle);
    await page.keyboard.press('Enter');
    await expect(page.getByText(taskTitle)).toBeVisible({ timeout: 6_000 });

    await page.getByText(taskTitle).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5_000 });

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3_000 });
  });
});
