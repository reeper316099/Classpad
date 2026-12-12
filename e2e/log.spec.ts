import { expect, test } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cleanup, launch, type App } from './harness';

const dataDir = mkdtempSync(path.join(tmpdir(), 'classpad-e2e-log-'));
let app: App;

test.afterAll(async () => {
  await app?.close();
  cleanup(dataDir);
});

test('an error nothing caught is written to the log file in the data folder', async () => {
  let page;
  ({ app, page } = await launch(dataDir));
  const file = path.join(dataDir, 'logs', 'classpad.log');
  expect(existsSync(file)).toBe(false); // nothing is written until something goes wrong

  await page.evaluate(() => {
    void Promise.reject(new Error('e2e-unhandled-marker'));
  });
  await expect
    .poll(() => (existsSync(file) ? readFileSync(file, 'utf8') : ''), { timeout: 10_000 })
    .toContain('e2e-unhandled-marker');
  const text = readFileSync(file, 'utf8');
  expect(text).toMatch(/^\d{4}-\d\d-\d\dT[\d:]+Z WEB-ERROR /m);
  expect(text).toContain('Classpad');
});
