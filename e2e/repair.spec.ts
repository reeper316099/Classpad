import { expect, test } from '@playwright/test';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-repair-'));
let app: App | undefined;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('a damaged data file is set aside, and the user is told, until they dismiss it', async () => {
  // a first run makes some data, then the program is closed
  let first = await launch(dataDir);
  app = first.app;
  await first.page.evaluate(() =>
    fetch('/api/v1/semesters', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${window.classpad!.api.token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ name: 'Fall', start: '2026-09-01', end: '2026-12-20' }),
    }),
  );
  await app.close();
  app = undefined;

  // the file is damaged while the app is closed (a crash mid-write, a bad sync, a hand edit)
  const file = path.join(dataDir, 'data', 'semesters.json');
  expect(existsSync(file)).toBe(true);
  writeFileSync(file, '{ this is not json');

  // a clean start has nothing to say; this one must
  first = await launch(dataDir);
  app = first.app;
  const page = first.page;
  const banner = page.getByRole('alert').filter({ hasText: 'needed repair' });
  await expect(banner).toBeVisible({ timeout: 15000 });
  await expect(banner).toContainText('semesters.json');
  await expect(banner).toContainText(/restored it|set aside/);
  await expect(banner).toContainText('quarantine/');

  // the damaged copy really is kept, and the log says a repair happened without naming the file
  const kept = readdirSync(path.join(dataDir, 'quarantine'));
  expect(kept.length).toBeGreaterThan(0);
  const log = readFileSync(path.join(dataDir, 'logs', 'classpad.log'), 'utf8');
  expect(log).toMatch(/repair: a semesters file was damaged/);
  expect(log).not.toContain('semesters.json');

  // it stays when you move around the app, and when you reload
  await page.evaluate(() => (location.hash = '#/settings'));
  await expect(banner).toBeVisible();
  await page.reload();
  await expect(banner).toBeVisible();

  // dismissing it clears it for good (for this run)
  await banner.getByRole('button', { name: 'Dismiss' }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await page.waitForSelector('h1, h2');
  await expect(page.getByRole('alert').filter({ hasText: 'needed repair' })).toHaveCount(0);
});

test('a normal start shows no repair notice', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-clean-'));
  const { app: a, page } = await launch(dir);
  await page.waitForSelector('h1, h2');
  await expect(page.getByRole('alert').filter({ hasText: /repair|ignored|attention/ })).toHaveCount(
    0,
  );
  await a.close();
  cleanup(dir);
});
