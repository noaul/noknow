import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  resolvePolicy,
} from '../src/core/settings.js';
import {
  applyOffset,
  getOrCreateNoiseEntry,
  samplePlanarLaplaceOffset,
} from '../src/core/geo.js';

test('site rule overrides the default privacy mode', () => {
  const settings = normalizeSettings({
    ...DEFAULT_SETTINGS,
    defaultMode: 'fuzzy',
    siteRules: {
      'maps.example.com': { mode: 'real' },
    },
  });

  assert.deepEqual(resolvePolicy(settings, 'maps.example.com'), {
    mode: 'real',
    radius: 500,
    cacheMinutes: 30,
    source: 'site',
  });
});

test('disabled extension always passes through the real location', () => {
  const settings = normalizeSettings({
    ...DEFAULT_SETTINGS,
    enabled: false,
    defaultMode: 'deny',
  });

  assert.equal(resolvePolicy(settings, 'example.com').mode, 'real');
  assert.equal(resolvePolicy(settings, 'example.com').source, 'disabled');
});

test('invalid settings are clamped to safe defaults', () => {
  const settings = normalizeSettings({
    defaultMode: 'unknown',
    defaultRadius: -50,
    defaultCacheMinutes: 100000,
    fixedLocation: { latitude: 120, longitude: -400, accuracy: 0 },
  });

  assert.equal(settings.defaultMode, 'fuzzy');
  assert.equal(settings.defaultRadius, 100);
  assert.equal(settings.defaultCacheMinutes, 1440);
  assert.deepEqual(settings.fixedLocation, {
    latitude: 90,
    longitude: -180,
    accuracy: 1,
  });
});

test('noise entry is reused until its cache expires', () => {
  const first = getOrCreateNoiseEntry({}, 'example.com:500', 1000, 60_000, () => ({
    northMeters: 120,
    eastMeters: -80,
  }));
  const second = getOrCreateNoiseEntry(first.cache, 'example.com:500', 20_000, 60_000, () => {
    throw new Error('cached entry should be reused');
  });
  const third = getOrCreateNoiseEntry(second.cache, 'example.com:500', 62_000, 60_000, () => ({
    northMeters: 10,
    eastMeters: 20,
  }));

  assert.equal(first.reused, false);
  assert.equal(second.reused, true);
  assert.deepEqual(second.entry, first.entry);
  assert.equal(third.reused, false);
  assert.equal(third.entry.northMeters, 10);
});

test('planar Laplace sampler returns a finite offset', () => {
  const values = [0.25, 0.75];
  const offset = samplePlanarLaplaceOffset(500, () => values.shift());

  assert.ok(Number.isFinite(offset.northMeters));
  assert.ok(Number.isFinite(offset.eastMeters));
  assert.ok(Math.hypot(offset.northMeters, offset.eastMeters) > 0);
});

test('applying an offset preserves coordinate bounds and metadata', () => {
  const result = applyOffset({
    latitude: 89.999,
    longitude: 179.999,
    accuracy: 12,
    altitude: 4,
    altitudeAccuracy: 2,
    heading: 180,
    speed: 3,
  }, {
    northMeters: 500,
    eastMeters: 500,
  }, 900);

  assert.ok(result.latitude >= -90 && result.latitude <= 90);
  assert.ok(result.longitude >= -180 && result.longitude <= 180);
  assert.equal(result.accuracy, 912);
  assert.equal(result.altitude, null);
  assert.equal(result.heading, null);
});
