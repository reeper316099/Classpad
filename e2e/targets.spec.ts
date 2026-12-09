import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-targets-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

// WCAG 2.2 (2.5.8): a control is at least 24 x 24 px. Checkboxes and radios are 16 px but sit inside
// a label that activates them, so they are left out; links inside a sentence are exempt by the rule.
test('buttons, links, fields and selects are at least 24 px on the main screens', async () => {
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
  const tooSmall: string[] = [];
  for (const route of [
    '#/',
    '#/classes',
    '#/assignments',
    '#/assignments?view=board',
    '#/grades',
    '#/planner',
    '#/study',
    '#/settings',
  ]) {
    await page.evaluate((h) => (location.hash = h), route);
    await page.waitForTimeout(600);
    const found = await page.evaluate(() => {
      const out: string[] = [];
      const sel =
        'button, a[href], input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, [role=button], [role=tab]';
      for (const e of document.querySelectorAll<HTMLElement>(sel)) {
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height || e.closest('.sr-only')) continue;
        if (e.tagName === 'A' && e.closest('p, .hint, .sub, .note')) continue;
        if (b.width < 24 || b.height < 24)
          out.push(
            `${e.tagName.toLowerCase()}.${e.className} ${Math.round(b.width)}x${Math.round(b.height)}`,
          );
      }
      return [...new Set(out)];
    });
    tooSmall.push(...found.map((f) => `${route}: ${f}`));
  }
  expect(tooSmall).toEqual([]);
});
