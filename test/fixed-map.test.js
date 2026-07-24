import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeMapPoint } from '../src/core/fixed-map.js';

test('map selection clamps coordinates to valid geolocation bounds', () => {
  assert.deepEqual(normalizeMapPoint({ latitude: 95, longitude: -200 }), {
    latitude: 90,
    longitude: -180,
  });
});

test('map selection rounds coordinates for stable form values', () => {
  assert.deepEqual(normalizeMapPoint({
    latitude: 12.3456789,
    longitude: 98.7654321,
  }), {
    latitude: 12.345679,
    longitude: 98.765432,
  });
});

test('invalid map coordinates fall back to the saved point', () => {
  assert.deepEqual(
    normalizeMapPoint(
      { latitude: Number.NaN, longitude: undefined },
      { latitude: 39.9042, longitude: 116.4074 },
    ),
    { latitude: 39.9042, longitude: 116.4074 },
  );
});
