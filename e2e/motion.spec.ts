import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-motion-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

const seconds = (sel: string) =>
  page.evaluate((s) => getComputedStyle(document.querySelector(s)!).animationDuration, sel);

test('sections and bars animate normally, and stop for reduced motion', async () => {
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
  await page.waitForSelector('main.content');
  // normal motion: the section fade is on and short (under a quarter of a second)
  const normal = parseFloat(await seconds('main.content'));
  expect(normal).toBeGreaterThan(0.05);
  expect(normal).toBeLessThan(0.25);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(parseFloat(await seconds('main.content'))).toBeLessThan(0.001);
  const t = await page.evaluate(
    () => getComputedStyle(document.querySelector('.nav a')!).transitionDuration,
  );
  expect(parseFloat(t)).toBeLessThan(0.001);

  // switching section keeps working and the page stays usable
  await page.evaluate(() => (location.hash = '#/assignments'));
  await expect(page.getByRole('heading', { name: 'Assignments', level: 1 })).toBeVisible();
});
