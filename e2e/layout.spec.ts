import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-layout-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

// 640 x 400 is what a 1280 x 800 window looks like at 200% zoom, so this covers text scaling too.
// A table may scroll inside its own box (it says so); the page itself must never scroll sideways.
const SIZES = [
  [640, 400],
  [800, 560],
  [1280, 800],
  [1920, 1080],
  [2560, 1440],
] as const;

test('no screen scrolls sideways or loses its heading, from 640 px to 2560 px wide', async () => {
  test.setTimeout(240000);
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
  const problems: string[] = [];
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    for (const route of [
      '#/',
      '#/classes',
      '#/assignments',
      '#/assignments?view=board',
      '#/grades',
      '#/gpa',
      '#/planner',
      '#/study',
      '#/settings',
      '#/import',
    ]) {
      await page.evaluate((r) => (location.hash = r), route);
      await page.waitForTimeout(450);
      const r = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        heading: !!document.querySelector('main h1'),
      }));
      if (r.overflow > 1) problems.push(`${w}x${h} ${route}: ${r.overflow}px too wide`);
      if (!r.heading) problems.push(`${w}x${h} ${route}: no heading`);
    }
  }
  expect(problems).toEqual([]);
});
