#!/usr/bin/env node
// Builds Classpad from this checkout and installs it as /Applications/Classpad.app (macOS).
//
//   node scripts/install-mac.mjs [--version 1.2.3] [--dest /Applications]
//   npm run install:mac
//
// It builds for this Mac's chip only (the universal build for releases is package-desktop.mjs),
// assembles the app in a temporary folder, swaps it into place, then removes everything it made:
// the temporary folder, the old copy of the app, the build/ binary, the web interface copied into
// cmd/classpad/web and apps/web/dist. Your data folder is never touched. If Classpad is running it
// stops without changing anything; quit it and run this again.
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'darwin') {
  console.error('✖ This script installs the macOS app; use scripts/package-desktop.mjs elsewhere.');
  process.exit(1);
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const dest = arg('dest', '/Applications');
const target = path.join(dest, 'Classpad.app');
const env = { ...process.env, PATH: `${process.env.PATH}:${path.join(homedir(), 'go/bin')}` };

const sh = (cmd, args, opts = {}) =>
  spawnSync(cmd, args, { cwd: root, encoding: 'utf8', env, ...opts });
const run = (cmd, args, opts = {}) => {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const r = sh(cmd, args, { stdio: 'inherit', ...opts });
  if (r.error || r.status !== 0) fail(`${cmd} ${args[0] ?? ''} failed`);
};
function fail(msg) {
  console.error(`✖ ${msg}`);
  cleanup();
  process.exit(1);
}

// ---- checks before anything is built or changed
if (!existsSync(path.join(root, 'node_modules')))
  fail('run `npm ci` first (node_modules is missing)');
for (const tool of ['go', 'wails3', 'lipo', 'codesign', 'ditto'])
  if (sh('which', [tool]).status !== 0)
    fail(
      tool === 'wails3'
        ? 'wails3 is missing: go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0'
        : `${tool} is missing`,
    );
if (sh('pgrep', ['-x', 'Classpad']).status === 0)
  fail('Classpad is running. Quit it, then run this again (nothing was changed).');

const tag = sh('git', ['describe', '--tags', '--abbrev=0']).stdout?.trim().replace(/^v/, '') ?? '';
const version = arg('version', /^\d+\.\d+\.\d+$/.test(tag) ? tag : '0.0.0');
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`version must be x.y.z, got ${version}`);

// ---- what exists now, so cleanup only removes what this run created
const generated = [
  ['build', existsSync(path.join(root, 'build'))],
  ['apps/web/dist', existsSync(path.join(root, 'apps/web/dist'))],
];
const webDir = path.join(root, 'cmd/classpad/web');
const work = mkdtempSync(path.join(tmpdir(), 'classpad-install-'));
const staging = path.join(dest, '.Classpad-installing.app');
const backup = path.join(work, 'previous', 'Classpad.app');

function cleanup() {
  rmSync(work, { recursive: true, force: true });
  rmSync(staging, { recursive: true, force: true });
  for (const [rel, existed] of generated)
    if (!existed) rmSync(path.join(root, rel), { recursive: true, force: true });
  if (existsSync(webDir))
    for (const f of readdirSync(webDir))
      if (f !== 'README.txt') rmSync(path.join(webDir, f), { recursive: true, force: true });
  rmSync(path.join(root, 'build/classpad'), { force: true });
}

try {
  // ---- build the program for this Mac's chip
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  const bin = path.join(work, 'classpad');
  run(
    process.execPath,
    ['scripts/build-desktop.mjs', '--out', bin, '--version', `${version}-local`],
    { env: { ...env, GOARCH: arch, CGO_ENABLED: '1' } },
  );

  // ---- assemble the app bundle
  const icns = path.join(work, 'icon.icns');
  run('wails3', [
    'generate',
    'icons',
    '-input',
    path.join(root, 'packaging/icons/icon.png'),
    '-macfilename',
    icns,
    '-windowsfilename',
    path.join(work, 'icon.ico'),
  ]);
  const app = path.join(work, 'Classpad.app');
  mkdirSync(path.join(app, 'Contents/MacOS'), { recursive: true });
  mkdirSync(path.join(app, 'Contents/Resources'), { recursive: true });
  cpSync(bin, path.join(app, 'Contents/MacOS/Classpad'));
  writeFileSync(
    path.join(app, 'Contents/Info.plist'),
    readFileSync(path.join(root, 'packaging/darwin/Info.plist'), 'utf8').replaceAll(
      '{{VERSION}}',
      version,
    ),
  );
  cpSync(icns, path.join(app, 'Contents/Resources/icon.icns'));
  // ad-hoc signature, as in the release build (see docs/PACKAGING.md)
  run('codesign', ['--force', '--deep', '--sign', '-', app]);
  run('codesign', ['--verify', '--deep', '--strict', app]);

  // ---- swap it in: stage beside the target, move the old one aside, rename into place
  rmSync(staging, { recursive: true, force: true });
  run('ditto', [app, staging]);
  mkdirSync(path.dirname(backup), { recursive: true });
  const hadOld = existsSync(target);
  if (hadOld) run('mv', [target, backup]);
  try {
    renameSync(staging, target);
  } catch (e) {
    if (hadOld) run('mv', [backup, target]); // put the old one back
    throw e;
  }
  run('codesign', ['--verify', '--deep', '--strict', target]);
  console.log(`\n✔ Installed ${target} (version ${version})`);
} catch (e) {
  fail(e.message);
}

// ---- remove everything this run made, then check nothing is left lying around
cleanup();
const leftovers = [work, staging, path.join(root, 'build/classpad')].filter((p) => existsSync(p));
const strays = sh(
  'find',
  [
    root,
    tmpdir(),
    dest,
    '-maxdepth',
    '4',
    '-name',
    '*.app',
    '-not',
    '-path',
    '*/node_modules/*',
    '-not',
    '-path',
    target,
    '-not',
    '-path',
    `${target}/*`,
  ],
  { stdio: ['ignore', 'pipe', 'ignore'] },
)
  .stdout.split('\n')
  // real app bundles only: WebKit also keeps cache folders called *.app in the temp folder
  .filter((p) => p && /classpad/i.test(p) && existsSync(path.join(p, 'Contents/Info.plist')));
if (leftovers.length || strays.length) {
  console.error('✖ Left over:', [...leftovers, ...strays].join('\n  '));
  process.exit(1);
}
console.log('✔ Build files removed; Classpad.app in', dest, 'is the only copy.');
