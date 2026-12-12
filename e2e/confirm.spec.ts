import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-confirm-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('deleting asks in the app, defaults to Cancel, and undo brings a study session back', async () => {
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

  // a native dialog would be a bug now: fail loudly if one opens
  page.on('dialog', (d) => {
    void d.dismiss();
    throw new Error(`native dialog opened: ${d.message()}`);
  });

  // settings: delete demo data asks in the app; Cancel focused; Escape keeps the data
  await page.evaluate(() => (location.hash = '#/settings'));
  await page.getByRole('button', { name: 'Delete demo data' }).click();
  const dlg = page.getByRole('dialog', { name: 'Delete the demo data?' });
  await expect(dlg).toBeVisible();
  await expect(
    dlg.getByText('Your own classes, assignments and notes are not touched.'),
  ).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(page.getByRole('button', { name: 'Delete demo data' })).toBeVisible();

  // Cancel button also keeps it
  await page.getByRole('button', { name: 'Delete demo data' }).click();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole('button', { name: 'Delete demo data' })).toBeVisible();

  // study session: deleting offers Undo, and Undo puts it back
  await page.evaluate(() => (location.hash = '#/study'));
  const delBtn = page.getByRole('button', { name: 'Delete session' });
  await expect(delBtn.first()).toBeVisible();
  const before = await delBtn.count();
  await delBtn.first().click();
  await expect(page.getByText('Deleted study session')).toBeVisible();
  await expect(delBtn).toHaveCount(before - 1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(delBtn).toHaveCount(before);

  // the destructive confirm really deletes
  await page.evaluate(() => (location.hash = '#/settings'));
  await page.getByRole('button', { name: 'Delete demo data' }).click();
  await dlg.getByRole('button', { name: 'Delete demo data' }).click();
  await expect(page.getByText('Demo data deleted')).toBeVisible();
});
