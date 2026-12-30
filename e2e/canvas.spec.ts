import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, launch, type App } from './harness';

// Importing an invented Canvas grades page.
const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-canvas-'));
const fixture = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../fixtures/synthetic/canvas-grades.html',
);
let app: App;
let page: Page;

test.beforeAll(async () => {
  ({ app, page } = await launch(dataDir));
  await page.evaluate(async () => {
    const post = (url: string, body: object) =>
      fetch(`/api/v1${url}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${window.classpad!.api.token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      }).then((r) => r.json());
    const sem = await post('/semesters', { name: 'Demo term', isCurrent: true });
    await post('/classes', { name: 'Examples', code: 'DEMO 101', semesterId: sem.id });
  });
  await page.reload();
});
test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('a Canvas grades page is previewed, imported and undone', async () => {
  await page.evaluate(() => (location.hash = '#/import'));
  await page.getByLabel('What to import').selectOption({ label: 'Canvas grades page (.html)' });
  await expect(
    page.getByRole('heading', { name: 'How to get the file from Canvas' }),
  ).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(fixture);
  await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();
  await expect(page.getByLabel('Class', { exact: true }).locator('option:checked')).toHaveText(
    'Examples',
  );
  await expect(page.getByText('Class grade: no grade yet → 90% A-')).toBeVisible();
  await expect(page.getByText('5 to add, 0 to update')).toBeVisible();
  await page.screenshot({ path: path.join(tmpdir(), 'classpad-canvas.png'), fullPage: true });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('5 assignments added')).toBeVisible();
  await page.getByRole('button', { name: 'Undo this import' }).click();
  await expect(page.getByText('Import undone')).toBeVisible();
});
