// Screenshots of the app with invented DEMO data in a throwaway data folder: the Go server serves the
// built interface and a headless browser takes the pictures. The clock is fixed (server and page), so
// two runs show the same dates and "before" and "after" pictures can be compared.
//
//   npm run build -w @classpad/web
//   node scripts/screenshots.mjs                       # the README set, into docs/screenshots
//   node scripts/screenshots.mjs --all --out DIR       # every screen and state, both themes
//   options: --engine chromium|webkit (default chromium; webkit is the macOS and Linux app's engine)
//            --web DIR   the built interface to serve (default apps/web/dist)
//            --gallery   also shoot the development-only component gallery (needs a build made with
//                        VITE_COMPONENT_GALLERY=1, passed with --web)
import { chromium, webkit } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const NOW = '2026-11-27T17:00:00Z'; // a Friday, noon in New York
const ZONE = 'America/New_York';
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const all = process.argv.includes('--all');
const gallery = process.argv.includes('--gallery');
const engine = arg('engine', 'chromium') === 'webkit' ? webkit : chromium;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(root, arg('out', 'docs/screenshots'));
mkdirSync(out, { recursive: true });

const work = mkdtempSync(path.join(tmpdir(), 'classpad-shots-'));
const bin = path.join(work, `server${process.platform === 'win32' ? '.exe' : ''}`);
if (
  spawnSync('go', ['build', '-o', bin, './cmd/classpad-server'], { cwd: root, stdio: 'inherit' })
    .status
)
  process.exit(1);
const token = randomBytes(32).toString('hex');
const server = spawn(
  bin,
  [
    '--data-dir',
    path.join(work, 'data'),
    '--static',
    path.resolve(root, arg('web', 'apps/web/dist')),
    '--exit-with-stdin',
  ],
  {
    env: { ...process.env, CLASSPAD_TOKEN: token, CLASSPAD_TEST_CLOCK: NOW, TZ: ZONE },
    stdio: ['pipe', 'pipe', 'inherit'],
  },
);
const { url } = JSON.parse(
  await new Promise((resolve) => createInterface({ input: server.stdout }).once('line', resolve)),
);
const api = async (method, route, body) => {
  const res = await fetch(`${url}/api/v1${route}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return res.status === 204 ? null : res.json();
};
const browser = await engine.launch();

/** A page like the desktop app's: its bridge gives the token; theme follows the colour scheme. */
async function open(scheme, size = { width: 1280, height: 800 }) {
  const context = await browser.newContext({
    viewport: size,
    colorScheme: scheme,
    timezoneId: ZONE,
  });
  await context.addInitScript((t) => {
    window.classpad = {
      api: { baseUrl: '', token: t },
      onMenu: () => () => {},
      version: 'demo',
      dataDir: '~/Classpad (demo)',
    };
  }, token);
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  await page.goto(`${url}/`);
  return { context, page };
}
async function shot(page, name, scheme, fullPage = false) {
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, `${name}-${scheme}.png`), fullPage });
}
const go = (page, route) => page.evaluate((h) => (location.hash = h), route);

try {
  if (all) {
    for (const scheme of ['light', 'dark']) {
      const { context, page } = await open(scheme); // before any data: the welcome screen
      await shot(page, '00-welcome', scheme);
      await context.close();
    }
  }
  await api('POST', '/demo/load', {});
  const notes = (await api('GET', '/notes?limit=100')).items;
  const note = notes.find((n) => /sampling/i.test(n.title)) ?? notes[0];

  if (!all) {
    const shots = [
      ['dashboard', '/'],
      ['grades', '/grades'],
      ['notes', `/notes/${note.id}`],
      ['planner', '/planner'],
      ['gpa', '/gpa'],
    ];
    for (const scheme of ['light', 'dark']) {
      const { context, page } = await open(scheme);
      for (const [name, route] of shots) {
        await go(page, route);
        await shot(page, name, scheme);
      }
      await context.close();
    }
  } else {
    // every optional module on, with a little invented content, so their screens exist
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
    await api('PUT', '/settings', {
      prefs: { 'classpad-ui': JSON.stringify({ state: { modules }, version: 0 }) },
    });
    await api('POST', '/journal', {
      date: '2026-11-26',
      title: 'Study day',
      markdown: 'Lorem ipsum.',
    });
    await api('POST', '/flashcards', { front: 'Lorem ___', back: 'ipsum' });
    await api('POST', '/budget', { purchase: 'Lorem notebook', cost: 4.5, date: '2026-11-20' });
    const classes = (await api('GET', '/classes?limit=100&sort=name')).items;
    const cls = classes.find((c) => c.code === 'LOR 101') ?? classes[0];
    const routes = [
      ['01-dashboard', '/'],
      ['02-classes', '/classes'],
      ['03-class', `/classes/${cls.id}`],
      ['04-assignments', '/assignments'],
      ['04b-board', '/assignments?view=board'],
      ['05-grades', '/grades'],
      ['06-gpa', '/gpa'],
      ['07-notes', `/notes/${note.id}`],
      ['08-planner', '/planner'],
      ['09-study', '/study'],
      ['10-flashcards', '/flashcards'],
      ['11-journal', '/journal'],
      ['12-budget', '/modules/budget'],
      ['13-contacts-empty', '/modules/contacts'],
      ['14-import', '/import'],
      ['15-settings', '/settings'],
    ];
    for (const scheme of ['light', 'dark']) {
      const { context, page } = await open(scheme);
      for (const [name, route] of routes) {
        await go(page, route);
        await shot(page, name, scheme);
      }
      await go(page, '/');
      await page.keyboard.press('ControlOrMeta+k');
      await shot(page, '16-palette', scheme);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400); // let the palette hand the keyboard back
      await page.keyboard.press('a');
      await shot(page, '17-dialog-assignment', scheme);
      await page.keyboard.press('Escape');
      // the confirmation dialog and the About screen
      await go(page, '/settings');
      await page.getByRole('button', { name: 'Delete demo data' }).click();
      await page.waitForTimeout(300);
      await shot(page, '17-dialog-confirm', scheme);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: 'About Classpad' }).click();
      await page.waitForTimeout(300);
      await shot(page, '17-dialog-about', scheme);
      await page.keyboard.press('Escape');
      // keyboard focus: a few Tabs from the top of a list screen
      await go(page, '/assignments');
      await page.locator('h1').click();
      for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
      await shot(page, '18-focus', scheme);
      if (gallery) {
        // the development-only component gallery, which sits inside the app (scrolls inside .main)
        await go(page, '/dev/components');
        await page.addStyleTag({
          content: '.sidebar{position:static!important;height:auto!important}',
        });
        await shot(page, '20-gallery', scheme, true);
      }
      await context.close();
    }
    // the app's minimum window, a large one, and 200% zoom of the default
    const sizes = [
      ['19-min', { width: 800, height: 560 }],
      ['19-wide', { width: 1920, height: 1080 }],
      ['19-zoom200', { width: 640, height: 400 }],
    ];
    for (const [label, size] of sizes) {
      const { context, page } = await open('light', size);
      for (const [name, route] of [
        ['dashboard', '/'],
        ['assignments', '/assignments'],
        ['notes', `/notes/${note.id}`],
      ]) {
        await go(page, route);
        await shot(page, `${label}-${name}`, 'light');
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
  const exited = new Promise((r) => server.once('exit', r));
  server.stdin.end();
  await exited;
  rmSync(work, { recursive: true, force: true });
}
console.log('Screenshots written to', path.relative(root, out) || out);
