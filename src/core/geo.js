const EARTH_RADIUS_METERS = 6_378_137;

function lambertWMinusOne(value) {
  if (value === -1 / Math.E) return -1;
  if (value >= 0 || value < -1 / Math.E) {
    throw new RangeError('Lambert W -1 input is outside its real domain');
  }

  let estimate = value < -0.05
    ? Math.log(-value)
    : Math.log(-value) - Math.log(-Math.log(-value));
  estimate = Math.min(-1.0000001, estimate);

  for (let index = 0; index < 50; index += 1) {
    const exp = Math.exp(estimate);
    const product = estimate * exp;
    const delta = (product - value)
      / (exp * (estimate + 1) - ((estimate + 2) * (product - value)) / (2 * estimate + 2));
    estimate -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }

  return estimate;
}

function normalizedRandom(random) {
  const value = Number(random());
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1 - Number.EPSILON, Math.max(Number.EPSILON, value));
}

export function samplePlanarLaplaceOffset(radiusMeters, random = Math.random) {
  const radius = Math.max(1, Number(radiusMeters) || 1);
  const epsilon = 2 / radius;
  const probability = normalizedRandom(random);
  const angle = normalizedRandom(random) * Math.PI * 2;
  const distance = -(lambertWMinusOne((probability - 1) / Math.E) + 1) / epsilon;

  return {
    northMeters: Math.cos(angle) * distance,
    eastMeters: Math.sin(angle) * distance,
  };
}

export function privacyAccuracy(radiusMeters, confidence = 0.9) {
  const radius = Math.max(1, Number(radiusMeters) || 1);
  const probability = Math.min(1 - Number.EPSILON, Math.max(Number.EPSILON, confidence));
  const epsilon = 2 / radius;
  return Math.round(-(lambertWMinusOne((probability - 1) / Math.E) + 1) / epsilon);
}

export function applyOffset(coords, offset, extraAccuracy = 0) {
  const latitude = Number(coords.latitude);
  const longitude = Number(coords.longitude);
  const north = Number(offset.northMeters) || 0;
  const east = Number(offset.eastMeters) || 0;
  const distance = Math.hypot(north, east);
  const bearing = Math.atan2(east, north);
  const angularDistance = distance / EARTH_RADIUS_METERS;
  const startLatitude = latitude * Math.PI / 180;
  const startLongitude = longitude * Math.PI / 180;

  const endLatitude = Math.asin(
    Math.sin(startLatitude) * Math.cos(angularDistance)
      + Math.cos(startLatitude) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const endLongitude = startLongitude + Math.atan2(
    Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(startLatitude),
    Math.cos(angularDistance) - Math.sin(startLatitude) * Math.sin(endLatitude),
  );

  const normalizedLongitude = ((endLongitude * 180 / Math.PI + 540) % 360) - 180;

  return {
    latitude: endLatitude * 180 / Math.PI,
    longitude: normalizedLongitude,
    accuracy: Math.max(1, (Number(coords.accuracy) || 0) + Math.max(0, Number(extraAccuracy) || 0)),
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  };
}

export function getOrCreateNoiseEntry(cacheInput, key, now, ttlMs, createOffset) {
  const cache = { ...(cacheInput || {}) };
  const existing = cache[key];

  if (existing && Number(existing.expiresAt) > now) {
    return { entry: existing, cache, reused: true };
  }

  const offset = createOffset();
  const entry = {
    northMeters: Number(offset.northMeters) || 0,
    eastMeters: Number(offset.eastMeters) || 0,
    expiresAt: now + Math.max(0, Number(ttlMs) || 0),
  };
  cache[key] = entry;

  return { entry, cache, reused: false };
}
