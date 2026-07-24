import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const projectRoot = path.resolve(import.meta.dirname, '..');

async function pngDimensions(file) {
  const bytes = await readFile(path.join(projectRoot, file));
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

test('release manifest requests only store-justified permissions', async () => {
  const manifest = JSON.parse(await readFile(path.join(projectRoot, 'src/manifest.json'), 'utf8'));

  assert.equal(manifest.version, '1.0.0');
  assert.equal(manifest.minimum_chrome_version, '120');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions, ['http://*/*', 'https://*/*']);
  assert.equal(manifest.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");
  for (const script of manifest.content_scripts) {
    assert.deepEqual(script.matches, ['http://*/*', 'https://*/*']);
  }
});

test('store submission documents and required graphics are present', async () => {
  const requiredFiles = [
    'store/STORE_LISTING_ZH.md',
    'store/REVIEW_NOTES_ZH.md',
    'store/site/privacy-policy.html',
    'store/site/support.html',
    'store/site/site.css',
    'store/site/icon-128.png',
    'store/assets/small-promo-440x280.png',
    'store/assets/screenshot-settings-1280x800.png',
  ];
  await Promise.all(requiredFiles.map((file) => access(path.join(projectRoot, file))));

  assert.deepEqual(await pngDimensions('src/assets/icon-128.png'), { width: 128, height: 128 });
  assert.deepEqual(await pngDimensions('store/assets/small-promo-440x280.png'), { width: 440, height: 280 });
  assert.deepEqual(await pngDimensions('store/assets/screenshot-settings-1280x800.png'), { width: 1280, height: 800 });
});
