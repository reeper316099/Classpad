import { expect, test, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-unhappy-'));
let app: App;
let page: Page;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

const ROUTES = [
  '#/',
  '#/classes',
  '#/assignments',
  '#/notes',
  '#/planner',
  '#/study',
  '#/grades',
  '#/gpa',
  '#/settings',
  '#/import',
  '#/m/contacts',
  '#/journal',
];

/** Names what sticks out sideways ("" when nothing does), so a failure says where to look. */
const overflowsSideways = () =>
  page.evaluate(() => {
    const main = document.querySelector('main.content') as HTMLElement | null;
    if (!main) return '';
    const limit = window.innerWidth + 1;
    const out: string[] = [];
    for (const e of document.body.querySelectorAll('*')) {
      // a table or editor that scrolls inside its own box is fine: only the page must not scroll
      const inScroller = (n: Element | null): boolean => {
        for (; n && n !== document.body; n = n.parentElement) {
          if (n !== e && /(auto|scroll|hidden)/.test(getComputedStyle(n).overflowX)) return true;
        }
        return false;
      };
      if (inScroller(e)) continue;
      const r = (e as HTMLElement).getBoundingClientRect();
      if (r.width > 0 && r.right > limit && out.length < 4)
        out.push(
          `${e.tagName.toLowerCase()}.${(e as HTMLElement).className} (${(e.textContent ?? '').slice(0, 30)})`,
        );
    }
    const wide = (e: Element | null) => !!e && e.scrollWidth > e.clientWidth + 1;
    if (!out.length && (wide(document.documentElement) || wide(main))) out.push('the page itself');
    return out.join(' | ');
  });

const api = (method: string, url: string, body?: unknown) =>
  page.evaluate(
    async ([m, u, b]) => {
      const res = await fetch(`/api/v1${u as string}`, {
        method: m as string,
        headers: {
          authorization: `Bearer ${window.classpad!.api.token}`,
          'content-type': 'application/json',
        },
        body: b ? JSON.stringify(b) : undefined,
      });
      return (await res.json().catch(() => ({}))) as Record<string, unknown>;
    },
    [method, url, body] as const,
  );

test.describe.configure({ mode: 'serial' });

test('every screen opens with no data at all, without errors or sideways scrolling', async () => {
  test.setTimeout(180000);
  ({ app, page } = await launch(dataDir));
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  for (const r of ROUTES) {
    await page.evaluate((h) => (location.hash = h), r);
    await page.waitForSelector('h1, h2');
    await page.waitForTimeout(250);
    expect(await overflowsSideways(), `${r} scrolls sideways when empty`).toBe('');
  }
  expect(errors).toEqual([]);
});

test('very long names wrap or cut instead of breaking the layout', async () => {
  test.setTimeout(240000);
  const sem = await api('POST', '/semesters', {
    name: 'Term ' + 'long '.repeat(30),
    start: '2026-01-10',
    end: '2026-05-10',
  });
  const cls = await api('POST', '/classes', {
    name: 'Class ' + 'extraordinarily '.repeat(12),
    code: 'C'.repeat(30),
    semesterId: sem.id,
  });
  for (const title of ['Assignment ' + 'word '.repeat(60), 'U'.repeat(250)])
    await api('POST', '/assignments', { title, classId: cls.id, dueDate: '2026-02-01' });
  await api('POST', '/notes', {
    title: 'Note ' + 'title '.repeat(40),
    classId: cls.id,
    markdown: 'x'.repeat(400) + '\n\n| ' + 'h'.repeat(120) + ' | b |\n| --- | --- |\n| 1 | 2 |\n',
  });
  await page.reload();
  for (const r of [
    '#/',
    '#/classes',
    `#/classes/${cls.id}`,
    '#/assignments',
    '#/notes',
    '#/planner',
    '#/grades',
    '#/gpa',
  ]) {
    await page.evaluate((h) => (location.hash = h), r);
    await page.waitForSelector('h1, h2');
    await page.waitForTimeout(300);
    expect(await overflowsSideways(), `${r} scrolls sideways with long names`).toBe('');
  }
});

test('a request that fails says so; it never looks like "no data"', async () => {
  await page.evaluate(() => (location.hash = '#/assignments'));
  await page.waitForSelector('h1, h2');
  await page.route('**/api/v1/assignments*', (route) => route.abort('connectionrefused'));
  await page.reload();
  // a plain-words toast, not a raw "Failed to fetch"
  const toast = page.locator('.toast.error');
  await expect(toast.first()).toBeVisible({ timeout: 15000 });
  await expect(toast.first()).toContainText(/cannot reach|could not|restart/i);
  await expect(toast.first()).not.toContainText(/failed to fetch|TypeError|undefined/i);
  // and the page does not claim there is nothing to show
  await expect(page.getByText(/no assignments yet/i)).toHaveCount(0);
  await page.unroute('**/api/v1/assignments*');
});

test('a server error on save is explained and keeps what was typed', async () => {
  await page.reload();
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.route('**/api/v1/tasks', (route, req) =>
    req.method() === 'POST'
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'INTERNAL', message: 'internal error' } }),
        })
      : route.continue(),
  );
  await page.evaluate(() => (location.hash = '#/'));
  const box = page.getByLabel('Quick add task');
  await box.fill('Read chapter 3 fri');
  await box.press('Enter');
  const toast = page.locator('.toast.error').first();
  await expect(toast).toBeVisible({ timeout: 10000 });
  await expect(toast).toContainText('did not expect');
  await expect(toast).not.toContainText(/TypeError|undefined|\[object|^internal error$/i);
  await expect(box).toHaveValue('Read chapter 3 fri'); // nothing typed is lost
  expect(pageErrors).toEqual([]); // and nothing is thrown at the page
  await page.unroute('**/api/v1/tasks');
});

test('at 200% zoom the main screens still fit without sideways scrolling', async () => {
  await page.setViewportSize({ width: 640, height: 400 });
  for (const r of ['#/', '#/assignments', '#/classes', '#/settings', '#/import']) {
    await page.evaluate((h) => (location.hash = h), r);
    await page.waitForSelector('h1, h2');
    await page.waitForTimeout(300);
    expect(await overflowsSideways(), `${r} scrolls sideways at 200%`).toBe('');
  }
});
