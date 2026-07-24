import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const projectRoot = path.resolve(import.meta.dirname, '..');
const dist = path.join(projectRoot, 'dist');

test('build creates a loadable Manifest V3 extension', async () => {
  await execFileAsync(process.execPath, ['scripts/build.mjs'], { cwd: projectRoot });

  const expectedFiles = [
    'manifest.json',
    'background.js',
    'main.js',
    'bridge.js',
    'popup.html',
    'popup.css',
    'popup.js',
    'options.html',
    'options.css',
    'options.js',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'assets/icon-16.png',
    'assets/icon-32.png',
    'assets/icon-64.png',
    'assets/icon-128.png',
    'assets/world-map.png',
    'vendor/leaflet.css',
    'icons/ban.svg',
    'icons/crosshair.svg',
    'icons/download.svg',
    'icons/info.svg',
    'icons/map-pin.svg',
    'icons/rotate-ccw.svg',
    'icons/settings.svg',
    'icons/shield-check.svg',
    'icons/trash-2.svg',
    'icons/upload.svg',
  ];

  await Promise.all(expectedFiles.map((file) => access(path.join(dist, file))));

  const manifest = JSON.parse(await readFile(path.join(dist, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);

  for (const file of ['background.js', 'main.js', 'bridge.js', 'popup.js', 'options.js']) {
    const source = await readFile(path.join(dist, file), 'utf8');
    assert.doesNotMatch(source, /^\s*import\s/m, `${file} must not contain ESM imports`);
  }
});
