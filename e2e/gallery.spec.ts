import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, webDir, type App } from './harness';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-gallery-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('the component gallery is not part of the production build', async () => {
  ({ app, page } = await launch(dataDir));
  await page.evaluate(() => (location.hash = '#/dev/components'));
  await expect(page.getByRole('heading', { name: 'Welcome to Classpad' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Component gallery' })).toHaveCount(0);
  // and its code is not shipped at all
  const assets = path.join(webDir, 'assets');
  for (const f of readdirSync(assets).filter((n) => /\.(js|css)$/.test(n)))
    expect(readFileSync(path.join(assets, f), 'utf8'), f).not.toContain('Component gallery');
});

test('keyboard focus is always visible, on buttons, links, fields and selects', async () => {
  // demo data, so the screens have their real controls (selects, tables, cards)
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
  for (const route of ['#/', '#/assignments', '#/settings']) {
    await page.evaluate((h) => (location.hash = h), route);
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(tabKey);
      const f = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        return {
          tag: `${e.tagName.toLowerCase()}.${e.className}`,
          ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2,
          edge: s.borderBottomStyle !== 'none' && s.borderBottomColor !== s.borderTopColor,
        };
      });
      if (!f) continue;
      seen.add(f.tag);
      expect(f.ring || f.edge, `${route}: ${f.tag} shows no focus indicator`).toBe(true);
    }
    expect(seen.size, route).toBeGreaterThan(8);
  }
});
