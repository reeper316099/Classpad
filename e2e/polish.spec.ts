import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-polish-'));
let app: App;
let page: Page;

test.beforeAll(async () => {
  ({ app, page } = await launch(dataDir));
});
test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('About shows the name, version, license, links and where the log lives', async () => {
  await page.evaluate(() => (location.hash = '#/settings'));
  await page.getByRole('button', { name: 'About Classpad' }).click();
  const dlg = page.getByRole('dialog', { name: 'About Classpad' });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText('MIT License', { exact: true })).toBeVisible();
  await expect(dlg.getByText('Inter (SIL Open Font License 1.1)', { exact: false })).toBeVisible();
  await expect(dlg.getByText('KaTeX (math) (MIT License)')).toBeVisible();
  await expect(dlg.getByRole('link', { name: 'Third-party licenses' })).toHaveAttribute(
    'href',
    /THIRD-PARTY-LICENSES\.md$/,
  );
  await expect(dlg.getByText('classpad.log')).toBeVisible();
  await expect(dlg.getByText('never sent anywhere')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('Reset to defaults puts one group back, offers Undo, and leaves the rest alone', async () => {
  await page.evaluate(() => (location.hash = '#/settings'));
  const theme = page.getByRole('group', { name: 'Theme' });
  const density = page.getByRole('group', { name: 'Density' });
  const reset = page.getByRole('button', { name: 'Reset to defaults' }).first();
  await expect(reset).toBeDisabled(); // already at defaults

  await theme.getByRole('button', { name: 'Dark' }).click();
  await density.getByRole('button', { name: 'Compact' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(reset).toBeEnabled();

  await reset.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  await expect(density.getByRole('button', { name: 'Comfortable' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('Appearance reset to defaults')).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(density.getByRole('button', { name: 'Compact' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await reset.click(); // leave the app the way a fresh one is
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
});

test('math in a note table cell is drawn as math until you edit the cell', async () => {
  const id = await page.evaluate(async () => {
    const res = await fetch('/api/v1/notes', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${window.classpad!.api.token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Math table',
        markdown: '| Term | Value |\n| --- | --- |\n| growth | $x^2$ |\n| price | $5 to $10 |\n',
      }),
    });
    return ((await res.json()) as { id: string }).id;
  });
  await page.evaluate((nid) => (location.hash = `#/notes/${nid}`), id);
  const cells = page.locator('.af-table .af-cell');
  await expect(cells).toHaveCount(6);

  // the formula cell shows rendered math over its (hidden) source
  const mathCell = cells.nth(3);
  await expect(mathCell).toHaveClass(/has-math/);
  await expect(page.locator('.af-cell-view .katex')).toHaveCount(1);
  // a price is not math
  await expect(cells.nth(5)).not.toHaveClass(/has-math/);

  // clicking in reveals the source for editing
  await mathCell.click();
  await expect(mathCell).toBeFocused();
  await expect(mathCell).toHaveValue('$x^2$');
  await expect(page.locator('.af-cell-view .katex')).toBeHidden();

  // edit the formula, leave the cell: the rendering follows
  await mathCell.fill('$y^3$');
  await page.locator('h1, .be-page').first().click();
  await expect(page.locator('.af-cell-view .katex')).toHaveCount(1);
  await expect(page.locator('.af-cell-view:has(.katex)')).toContainText('y');
});
