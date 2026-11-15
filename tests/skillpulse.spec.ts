import { test, expect, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const TASK_PLACEHOLDER = 'e.g. Implement WebSocket heartbeat mechanism';
const TOPIC_PLACEHOLDER = 'e.g. Distributed Transactions & 2-Phase Commit';

// Every test starts from a clean browser: the app keeps everything in localStorage.
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

async function openTab(page: Page, name: RegExp) {
  await page.getByRole('button', { name }).first().click();
}

async function addTask(page: Page, title: string) {
  await openTab(page, /Daily Tasks/);
  await page.getByRole('button', { name: 'Add Task' }).first().click();
  await expect(page.getByRole('heading', { name: 'Add New Daily Task' })).toBeVisible();
  await page.getByPlaceholder(TASK_PLACEHOLDER).fill(title);
  await page.getByRole('button', { name: 'Create Task' }).click();
}

test.describe('Daily tasks', () => {
  test('adds a task and shows it in today\'s list', async ({ page }) => {
    const title = `Write Playwright tests ${Date.now()}`;

    await addTask(page, title);

    await expect(page.getByRole('heading', { name: 'Add New Daily Task' })).toBeHidden();
    await expect(page.getByText(title)).toBeVisible();
  });

  test('does not create a task without a title', async ({ page }) => {
    await openTab(page, /Daily Tasks/);
    await page.getByRole('button', { name: 'Add Task' }).first().click();

    await page.getByRole('button', { name: 'Create Task' }).click();

    // The required title field blocks submit, so the modal stays open.
    await expect(page.getByRole('heading', { name: 'Add New Daily Task' })).toBeVisible();
  });

  test('keeps the task after a page reload', async ({ page }) => {
    const title = `Persisted task ${Date.now()}`;
    await addTask(page, title);

    await page.reload();
    await openTab(page, /Daily Tasks/);

    await expect(page.getByText(title)).toBeVisible();
  });
});

test.describe('Learning journal', () => {
  test('saves a learning reflection', async ({ page }) => {
    const topic = `Playwright fixtures ${Date.now()}`;

    await openTab(page, /Learning Journal/);
    await page
      .getByRole('button', { name: /Log (Today's Learning|Learning Entry)/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: 'Log Daily Learning & Curve' })).toBeVisible();

    await page.getByPlaceholder(TOPIC_PLACEHOLDER).fill(topic);
    await page.getByRole('button', { name: 'Save Learning Log' }).click();

    await expect(page.getByRole('heading', { name: 'Log Daily Learning & Curve' })).toBeHidden();
    await expect(page.getByText(topic)).toBeVisible();
  });
});

test.describe('JSON export', () => {
  test('downloads a backup that contains the saved task', async ({ page }) => {
    const title = `Exported task ${Date.now()}`;
    await addTask(page, title);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTitle('Backup all data to JSON').click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/^skillpulse-backup-\d{4}-\d{2}-\d{2}\.json$/);

    const path = await download.path();
    const backup = JSON.parse(readFileSync(path, 'utf-8'));

    expect(backup.version).toBe(1);
    expect(Array.isArray(backup.tasks)).toBe(true);
    expect(Array.isArray(backup.learning)).toBe(true);
    expect(Array.isArray(backup.upskills)).toBe(true);
    expect(Array.isArray(backup.evidence)).toBe(true);
    expect(backup.tasks.map((t: { title: string }) => t.title)).toContain(title);
  });
});
