import {
  applyOffset,
  getOrCreateNoiseEntry,
  privacyAccuracy,
  samplePlanarLaplaceOffset,
} from './geo.js';
import {
  normalizeHostname,
  normalizeSettings,
  resolvePolicy,
} from './settings.js';

function clonePosition(position) {
  return {
    coords: {
      latitude: Number(position.coords.latitude),
      longitude: Number(position.coords.longitude),
      accuracy: Number(position.coords.accuracy) || 0,
      altitude: position.coords.altitude ?? null,
      altitudeAccuracy: position.coords.altitudeAccuracy ?? null,
      heading: position.coords.heading ?? null,
      speed: position.coords.speed ?? null,
    },
    timestamp: Number(position.timestamp) || Date.now(),
  };
}

function fixedPosition(settings, now) {
  return {
    coords: {
      ...settings.fixedLocation,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: now,
  };
}

export function protectPosition({
  settings: settingsInput,
  hostname,
  position,
  now = Date.now(),
  random = Math.random,
}) {
  const settings = normalizeSettings(settingsInput);
  const policy = resolvePolicy(settings, hostname);

  if (policy.mode === 'deny') {
    return {
      ok: false,
      error: {
        code: 1,
        message: '用户已通过位置隐私卫士拒绝定位请求',
      },
      policy,
      nextSettings: settings,
    };
  }

  if (policy.mode === 'fixed') {
    return {
      ok: true,
      position: fixedPosition(settings, now),
      policy,
      nextSettings: settings,
    };
  }

  if (!position?.coords) {
    return {
      ok: false,
      error: {
        code: 2,
        message: '无法获取当前位置',
      },
      policy,
      nextSettings: settings,
    };
  }

  if (policy.mode === 'real') {
    return {
      ok: true,
      position: clonePosition(position),
      policy,
      nextSettings: settings,
    };
  }

  const cacheKey = `${normalizeHostname(hostname)}:${Math.round(policy.radius)}`;
  const cacheResult = getOrCreateNoiseEntry(
    settings.noiseCache,
    cacheKey,
    now,
    policy.cacheMinutes * 60_000,
    () => samplePlanarLaplaceOffset(policy.radius, random),
  );
  const protectedCoords = applyOffset(
    position.coords,
    cacheResult.entry,
    privacyAccuracy(policy.radius),
  );

  return {
    ok: true,
    position: {
      coords: protectedCoords,
      timestamp: Number(position.timestamp) || now,
    },
    policy,
    nextSettings: {
      ...settings,
      noiseCache: cacheResult.cache,
    },
  };
}

export function publicProtectionResult(result) {
  if (result.ok) return { ok: true, position: result.position };
  return { ok: false, error: result.error };
}
