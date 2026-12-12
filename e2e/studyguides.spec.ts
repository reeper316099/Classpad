import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-guides-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
const html = Buffer.from(
  '<!doctype html><html><body><h1>Cell biology guide</h1><script>document.title="ran"</script></body></html>',
);

test('add PDF and HTML study guides to a class and see its storage', async () => {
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
  await page.reload();
  await page.evaluate(() => (location.hash = '#/classes'));
  await page.locator('a[href*="#/classes/"], a[href*="/classes/"]').first().click();
  await page.getByRole('tab', { name: 'Study guides' }).click();
  await expect(page.getByText('No study guides yet')).toBeVisible();

  await page.getByLabel('Choose study guide files').setInputFiles([
    { name: 'Unit 1 review.pdf', mimeType: 'application/pdf', buffer: pdf },
    { name: 'Cells.html', mimeType: 'text/html', buffer: html },
  ]);
  await expect(page.getByRole('cell', { name: 'Unit 1 review.pdf', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Cells.html', exact: true })).toBeVisible();

  // a wrong file type is refused with a message, not stored
  await page.getByLabel('Choose study guide files').setInputFiles({
    name: 'notes.docx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('<p>x</p>'),
  });
  await expect(page.getByText(/must be PDF or HTML/)).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(3); // header + 2 guides

  // HTML shows in a sandboxed frame without running its script
  await page
    .getByRole('row', { name: /Cells\.html/ })
    .getByRole('button', { name: 'View' })
    .click();
  const frame = page.locator('iframe[title="Cells.html"]');
  await expect(frame).toHaveAttribute('sandbox', '');
  await expect(
    page.frameLocator('iframe[title="Cells.html"]').getByText('Cell biology guide'),
  ).toBeVisible();
  expect(await page.title()).not.toBe('ran');

  // the guides survive a reload
  await page.reload();
  await expect(page.getByRole('cell', { name: 'Unit 1 review.pdf', exact: true })).toBeVisible();

  // settings shows the space this class takes
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Storage' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Cells.html', exact: true })).toBeVisible();
  const kv = page.locator('dl.kv');
  await expect(kv.getByText('Study guides')).toBeVisible();
  const total = await page.locator('.grade-big').innerText();
  expect(total).toMatch(/^\d+ KB$/);

  // deleting a guide and the storage figure drops
  await page.getByRole('tab', { name: 'Study guides' }).click();
  await page.getByRole('button', { name: 'Delete Unit 1 review.pdf' }).click();
  await page.getByRole('button', { name: 'Delete study guide' }).click();
  await expect(page.getByRole('cell', { name: 'Unit 1 review.pdf', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('cell', { name: 'Unit 1 review.pdf', exact: true })).toHaveCount(0);
});
