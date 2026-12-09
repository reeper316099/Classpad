import { expect, test, type Page } from '@playwright/test';
import { cleanup, launch, type App } from './harness';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-shell-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('Settings and Import & export stay reachable in the sidebar at every window size', async () => {
  ({ app, page } = await launch(dataDir));
  const call = (method: string, url: string, body: unknown) =>
    page.evaluate(
      async ([m, u, b]) =>
        fetch(`/api/v1${u}`, {
          method: m as string,
          headers: {
            authorization: `Bearer ${window.classpad!.api.token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(b),
        }).then((r) => r.status),
      [method, url, body] as const,
    );
  // demo data and every optional module on: the longest sidebar the app can have
  await call('POST', '/demo/load', {});
  const modules = Object.fromEntries(
    [
      'reading',
      'journal',
      'flashcards',
      'budget',
      'jobs',
      'activities',
      'admissions',
      'contacts',
    ].map((m) => [m, true]),
  );
  await call('PUT', '/settings', {
    prefs: { 'classpad-ui': JSON.stringify({ state: { modules }, version: 0 }) },
  });
  await page.reload();

  const sidebar = page.locator('aside.sidebar');
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1280, height: 600 },
    { width: 800, height: 560 },
    { width: 640, height: 400 },
  ]) {
    await page.setViewportSize(size);
    for (const name of ['Settings', 'Import & export'])
      await expect(
        sidebar.getByRole('link', { name, exact: true }),
        `${name} at ${size.width}×${size.height}`,
      ).toBeInViewport();
  }

  // and they still work as links in the narrow rail
  await sidebar.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
});
