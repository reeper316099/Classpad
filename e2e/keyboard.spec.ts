import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-keyboard-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

// A keyboard-only walk through the main screens: every stop shows a focus ring, focus always
// moves on (no trap), and it reaches both the sidebar and the page. Text editors (contenteditable)
// show a caret instead of a ring, so they are skipped.
test('keyboard walkthrough: visible focus, no traps, on every main screen', async () => {
  test.setTimeout(180000);
  ({ app, page } = await launch(dataDir));
  // every main screen, in both engines, must open without a single console or page error
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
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
  // WebKit's Tab only reaches form fields (like Safari); Option+Tab reaches every control
  const tabKey = test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  const problems: string[] = [];
  const stops: Record<string, number> = {};
  for (const route of [
    '#/',
    '#/classes',
    '#/assignments',
    '#/grades',
    '#/gpa',
    '#/planner',
    '#/study',
    '#/settings',
    '#/import',
  ]) {
    // a fresh load puts the tab order back at the top of the page
    await page.evaluate((h) => (location.hash = h), route);
    // let the screen finish loading first: reloading while its code is still downloading aborts the
    // download, and WebKit reports that as "Importing a module script failed" (the app is fine)
    await page.waitForSelector('h1');
    await page.reload();
    await page.waitForSelector('h1');
    await page.waitForTimeout(400);
    const seen = new Set<string>();
    let inMain = false;
    let inNav = false;
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press(tabKey);
      const info = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const cs = getComputedStyle(e);
        const ringed =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
          cs.boxShadow !== 'none';
        return {
          id: `${e.tagName}|${e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 30)}|${Math.round(e.getBoundingClientRect().top)}`,
          label: `${e.tagName.toLowerCase()} "${e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 24)}"`,
          ringed,
          editable: e.isContentEditable,
          main: !!e.closest('main'),
          nav: !!e.closest('.sidebar'),
        };
      });
      if (!info) break; // focus left the page: the cycle is complete
      if (seen.has(info.id)) break; // wrapped around
      seen.add(info.id);
      inMain ||= info.main;
      inNav ||= info.nav;
      if (!info.ringed && !info.editable) problems.push(`${route}: no focus ring on ${info.label}`);
    }
    stops[route] = seen.size;
    if (seen.size < 5) problems.push(`${route}: only ${seen.size} tab stops`);
    if (!inNav) problems.push(`${route}: sidebar not reachable`);
    if (!inMain && route !== '#/') problems.push(`${route}: page content not reachable`);
  }
  console.log('KEYBOARD stops', JSON.stringify(stops));
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
});
