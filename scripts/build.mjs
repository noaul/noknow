import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(projectRoot, 'src');
const distRoot = path.join(projectRoot, 'dist');

const scriptEntries = ['background', 'main', 'bridge', 'popup', 'options'];
const staticFiles = [
  'manifest.json',
  'popup.html',
  'popup.css',
  'options.html',
  'options.css',
];
const noticeFiles = ['LICENSE', 'THIRD_PARTY_NOTICES.md'];
const assetFiles = ['icon-16.png', 'icon-32.png', 'icon-64.png', 'icon-128.png', 'world-map.png'];
const iconFiles = [
  'ban.svg',
  'crosshair.svg',
  'download.svg',
  'info.svg',
  'map-pin.svg',
  'rotate-ccw.svg',
  'settings.svg',
  'shield-check.svg',
  'trash-2.svg',
  'upload.svg',
];

await rm(distRoot, { recursive: true, force: true });
await Promise.all([
  mkdir(distRoot, { recursive: true }),
  mkdir(path.join(distRoot, 'assets'), { recursive: true }),
  mkdir(path.join(distRoot, 'icons'), { recursive: true }),
  mkdir(path.join(distRoot, 'vendor'), { recursive: true }),
]);

await build({
  entryPoints: Object.fromEntries(
    scriptEntries.map((name) => [name, path.join(sourceRoot, `${name}.js`)]),
  ),
  outdir: distRoot,
  bundle: true,
  format: 'iife',
  target: ['chrome120'],
  legalComments: 'none',
  logLevel: 'info',
});

await Promise.all([
  ...staticFiles.map((file) => (
    copyFile(path.join(sourceRoot, file), path.join(distRoot, file))
  )),
  ...noticeFiles.map((file) => (
    copyFile(path.join(projectRoot, file), path.join(distRoot, file))
  )),
  ...assetFiles.map((file) => (
    copyFile(path.join(sourceRoot, 'assets', file), path.join(distRoot, 'assets', file))
  )),
  ...iconFiles.map((file) => (
    copyFile(
      path.join(projectRoot, 'node_modules', 'lucide-static', 'icons', file),
      path.join(distRoot, 'icons', file),
    )
  )),
  copyFile(
    path.join(projectRoot, 'node_modules', 'leaflet', 'dist', 'leaflet.css'),
    path.join(distRoot, 'vendor', 'leaflet.css'),
  ),
]);

console.log(`Built extension: ${distRoot}`);
