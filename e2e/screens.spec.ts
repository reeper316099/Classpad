import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

// The redesigned Dashboard and Assignments screens (demo data).
const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-screens-'));
let app: App;
let page: Page;

test.beforeAll(async () => {
  ({ app, page } = await launch(dataDir));
  await page.evaluate(() =>
    fetch('/api/v1/demo/load', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${window.classpad!.api.token}`,
        'content-type': 'application/json',
      },
      body: '{}',
    }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
});
test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('the dashboard leads with the next deadline, and every section is still there', async () => {
  await page.evaluate(() => (location.hash = '#/'));
  const hero = page.locator('.hero-card');
  await expect(hero.getByRole('heading', { name: 'Upcoming deadlines' })).toBeVisible();
  const title = hero.locator('.hero-title');
  await expect(title).toBeVisible();
  for (const h of ['Today', 'Study this week', 'GPA', 'Grades so far', 'Open tasks'])
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  // the headline deadline opens the same editor as before
  const name = (await title.textContent())!;
  await title.click();
  await expect(page.locator('dialog[open]').getByLabel('Title')).toHaveValue(name);
  await page.keyboard.press('Escape');
});

test('assignments: status chips filter, and a title opens a detail panel', async () => {
  await page.evaluate(() => (location.hash = '#/assignments'));
  const status = page.getByRole('group', { name: 'Filter by status' });
  await expect(status.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  const rows = page.locator('.t tbody tr');
  const all = await rows.count();
  await status.getByRole('button', { name: 'Not started' }).click();
  await expect(status.getByRole('button', { name: 'Not started' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await rows.count()).toBeLessThan(all);
  await status.getByRole('button', { name: 'All' }).click();
  await expect(rows).toHaveCount(all);

  await page.getByRole('button', { name: 'Homework 1', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Details for Homework 1' });
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Weight')).toBeVisible();
  await expect(page.locator('.t tr[data-selected="true"]')).toHaveCount(1);
  // Edit opens the editor for the same assignment
  await panel.getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('dialog[open]').getByLabel('Title')).toHaveValue('Homework 1');
  await page.keyboard.press('Escape');
  await panel.getByRole('button', { name: 'Close details' }).click();
  await expect(panel).toBeHidden();
});

test('assignments: deleting from the panel removes the row and offers Undo', async () => {
  await page.getByRole('button', { name: 'Homework 1', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Details for Homework 1' });
  await panel.getByRole('button', { name: 'Delete' }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Homework 1', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Homework 1', exact: true })).toBeVisible();
});

test('a window under 1100 px skips the panel and opens the editor, as before', async () => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.reload();
  await page.getByRole('button', { name: 'Homework 1', exact: true }).click();
  await expect(page.locator('dialog[open]').getByLabel('Title')).toHaveValue('Homework 1');
  await expect(page.getByRole('complementary', { name: /Details for/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  // and the dashboard stacks into one column without scrolling sideways
  await page.evaluate(() => (location.hash = '#/'));
  await expect(page.locator('.hero-card')).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('settings: the section list jumps to a card, and every section is still there', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => (location.hash = '#/settings'));
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await expect(nav).toBeVisible();
  for (const h of [
    'Appearance',
    'Modules',
    'Privacy & lock',
    'Calendar & time',
    'Reminders',
    'Pomodoro timer',
    'Grading schemes',
    'Your data',
    'About',
  ]) {
    await expect(page.getByRole('heading', { name: h, exact: true })).toBeAttached();
    await expect(nav.getByRole('button', { name: h, exact: true })).toBeVisible();
  }
  await nav.getByRole('button', { name: 'About', exact: true }).click();
  await expect(nav.getByRole('button', { name: 'About', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'About', exact: true })).toBeInViewport();
  // a narrow window drops the list; the cards are still all there
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(nav).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Pomodoro timer' })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
});

test('grades: classes are chips and switching one changes the workspace', async () => {
  await page.evaluate(() => (location.hash = '#/grades'));
  const chips = page.getByRole('group', { name: 'Class', exact: true });
  const buttons = chips.getByRole('button');
  expect(await buttons.count()).toBeGreaterThan(1);
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#\/grades\/.+/);
});

test('import & export: the section list jumps between Import, Export and the folder export', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => (location.hash = '#/import'));
  const nav = page.getByRole('navigation', { name: 'Import and export sections' });
  await expect(nav.getByRole('button', { name: 'Import a file', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Import', exact: true })).toBeVisible();
  await nav.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Export', exact: true })).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Export to a folder' })).toBeAttached();
  await page.setViewportSize({ width: 800, height: 800 });
  await expect(nav).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Export', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
});
