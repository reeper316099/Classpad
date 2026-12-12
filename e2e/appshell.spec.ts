import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

// The app shell: grouped sidebar, collapsible icon rail, term switcher, breadcrumb, New and View menus.
const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-appshell-'));
let app: App;
let page: Page;

const call = (method: string, p: string, body?: unknown) =>
  page.evaluate(
    async ([m, u, b]) => {
      const r = await fetch(`/api/v1${u}`, {
        method: m as string,
        headers: {
          authorization: `Bearer ${window.classpad!.api.token}`,
          'content-type': 'application/json',
        },
        body: b ? JSON.stringify(b) : undefined,
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [method, p, body] as const,
  );

test.beforeAll(async () => {
  ({ app, page } = await launch(dataDir));
  await call('POST', '/semesters', { name: 'Fall Term', start: '2026-09-01', end: '2026-12-20' });
  await call('POST', '/semesters', { name: 'Spring Term', start: '2027-01-10', end: '2027-05-20' });
  await page.reload();
});
test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

const side = () => page.locator('aside.sidebar');

test('the sidebar is grouped, and the top bar says where you are', async () => {
  await page.evaluate(() => (location.hash = '#/assignments'));
  await expect(side().getByRole('group', { name: 'Courses' })).toBeVisible();
  for (const n of ['Dashboard', 'Assignments', 'Planner', 'Notes'])
    await expect(side().getByRole('link', { name: n, exact: true })).toBeVisible();
  for (const n of ['Classes', 'Grades', 'GPA', 'Study'])
    await expect(
      side().getByRole('group', { name: 'Courses' }).getByRole('link', { name: n, exact: true }),
    ).toBeVisible();
  const crumb = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumb).toContainText('Assignments');
  await expect(crumb.locator('[aria-current="page"]')).toHaveText('Assignments');
});

test('the term card switches the semester', async () => {
  const picker = side().getByLabel('Semester');
  await picker.selectOption({ label: 'Spring Term' });
  await expect(side().locator('.term-name')).toHaveText('Spring Term');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Spring Term');
});

test('the sidebar collapses to icons and stays that way after a reload', async () => {
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-rail', 'on');
  const width = await side().evaluate((e) => e.getBoundingClientRect().width);
  expect(width).toBeLessThan(80);
  // still reachable by name, and still works
  await side().getByRole('link', { name: 'Planner', exact: true }).click();
  await expect(page).toHaveURL(/#\/planner/);
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-rail', 'on');
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.locator('.app')).not.toHaveAttribute('data-rail', 'on');
});

test('the Library group opens and closes', async () => {
  const lib = side().getByRole('button', { name: 'Library' });
  await expect(lib).toHaveAttribute('aria-expanded', 'true');
  await lib.click();
  await expect(lib).toHaveAttribute('aria-expanded', 'false');
  await expect(side().getByRole('link', { name: 'Reading', exact: true })).toBeHidden();
  await lib.click();
  await expect(side().getByRole('link', { name: 'Reading', exact: true })).toBeVisible();
});

test('the New menu creates things, by keyboard too', async () => {
  const btn = page.getByRole('button', { name: /^New/ }).first();
  await btn.click();
  const menu = page.getByRole('menu', { name: 'Create' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /New assignment/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(btn).toBeFocused();
  await btn.click();
  await menu.getByRole('menuitem', { name: /New task/ }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
});

test('View options change theme, density and privacy, and the choices are remembered', async () => {
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Compact' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: /Hide grades/ }).click();
  await expect(page.locator('html')).toHaveClass(/hide-grades/);
  // preferences are written to the data folder shortly after the last change
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  // put it back for the next test
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Light' }).click();
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Comfortable' }).click();
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: /Hide grades/ }).click();
});

test('a narrow window shows the icon rail on its own', async () => {
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('.app')).toHaveAttribute('data-rail', 'on');
  await expect(page.getByRole('button', { name: /sidebar/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open command palette' })).toBeVisible();
  // the search box must never run under the buttons beside it
  const gap = await page.evaluate(
    () =>
      document.querySelector('.topbar-actions')!.getBoundingClientRect().left -
      document.querySelector('.search-btn')!.getBoundingClientRect().right,
  );
  expect(gap).toBeGreaterThanOrEqual(-1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
