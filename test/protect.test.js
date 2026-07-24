import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_SETTINGS } from '../src/core/settings.js';
import { protectPosition, publicProtectionResult } from '../src/core/protect.js';

const realPosition = {
  coords: {
    latitude: 30,
    longitude: 120,
    accuracy: 15,
    altitude: 2,
    altitudeAccuracy: 1,
    heading: 0,
    speed: 0,
  },
  timestamp: 1234,
};

test('fixed mode returns configured coordinates without a real position', () => {
  const result = protectPosition({
    settings: {
      ...DEFAULT_SETTINGS,
      defaultMode: 'fixed',
      fixedLocation: { latitude: 40, longitude: 116, accuracy: 80 },
    },
    hostname: 'example.com',
    position: null,
    now: 2000,
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.position.coords, {
    latitude: 40,
    longitude: 116,
    accuracy: 80,
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  });
  assert.equal(result.position.timestamp, 2000);
});

test('deny mode returns a geolocation permission error', () => {
  const result = protectPosition({
    settings: { ...DEFAULT_SETTINGS, defaultMode: 'deny' },
    hostname: 'example.com',
    position: null,
    now: 2000,
  });

  assert.deepEqual(result.error, {
    code: 1,
    message: '用户已通过位置隐私卫士拒绝定位请求',
  });
});

test('real mode preserves the native position values', () => {
  const result = protectPosition({
    settings: { ...DEFAULT_SETTINGS, defaultMode: 'real' },
    hostname: 'example.com',
    position: realPosition,
    now: 2000,
  });

  assert.deepEqual(result.position, realPosition);
  assert.notEqual(result.position, realPosition);
});

test('fuzzy mode stores only a reusable offset and never the real position', () => {
  const values = [0.25, 0.75];
  const result = protectPosition({
    settings: { ...DEFAULT_SETTINGS, defaultMode: 'fuzzy' },
    hostname: 'example.com',
    position: realPosition,
    now: 2000,
    random: () => values.shift(),
  });

  assert.equal(result.ok, true);
  assert.notEqual(result.position.coords.latitude, realPosition.coords.latitude);
  const serializedCache = JSON.stringify(result.nextSettings.noiseCache);
  assert.equal(serializedCache.includes('latitude'), false);
  assert.equal(serializedCache.includes('longitude'), false);
});

test('page response excludes extension settings and policy metadata', () => {
  const internal = protectPosition({
    settings: { ...DEFAULT_SETTINGS, defaultMode: 'fixed' },
    hostname: 'example.com',
    position: null,
    now: 2000,
  });

  const result = publicProtectionResult(internal);
  assert.deepEqual(Object.keys(result).sort(), ['ok', 'position']);
});
