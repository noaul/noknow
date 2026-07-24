export const MODES = Object.freeze(['fuzzy', 'fixed', 'real', 'deny']);

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  defaultMode: 'fuzzy',
  defaultRadius: 500,
  defaultCacheMinutes: 30,
  fixedLocation: Object.freeze({
    latitude: 0,
    longitude: 0,
    accuracy: 100,
  }),
  siteRules: Object.freeze({}),
  noiseCache: Object.freeze({}),
});

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function normalizeMode(value, fallback = 'fuzzy') {
  return MODES.includes(value) ? value : fallback;
}

function normalizeRule(rule = {}) {
  return {
    mode: normalizeMode(rule.mode),
    ...(rule.radius === undefined ? {} : {
      radius: clamp(rule.radius, 100, 10_000, DEFAULT_SETTINGS.defaultRadius),
    }),
    ...(rule.cacheMinutes === undefined ? {} : {
      cacheMinutes: clamp(rule.cacheMinutes, 0, 1440, DEFAULT_SETTINGS.defaultCacheMinutes),
    }),
  };
}

export function normalizeHostname(value = '') {
  return String(value).trim().toLowerCase().replace(/^www\./, '');
}

export function normalizeSettings(input = {}) {
  const fixed = input.fixedLocation || {};
  const siteRules = {};

  for (const [hostname, rule] of Object.entries(input.siteRules || {})) {
    const normalizedHostname = normalizeHostname(hostname);
    if (normalizedHostname) siteRules[normalizedHostname] = normalizeRule(rule);
  }

  return {
    enabled: input.enabled !== false,
    defaultMode: normalizeMode(input.defaultMode),
    defaultRadius: clamp(input.defaultRadius, 100, 10_000, DEFAULT_SETTINGS.defaultRadius),
    defaultCacheMinutes: clamp(input.defaultCacheMinutes, 0, 1440, DEFAULT_SETTINGS.defaultCacheMinutes),
    fixedLocation: {
      latitude: clamp(fixed.latitude, -90, 90, DEFAULT_SETTINGS.fixedLocation.latitude),
      longitude: clamp(fixed.longitude, -180, 180, DEFAULT_SETTINGS.fixedLocation.longitude),
      accuracy: clamp(fixed.accuracy, 1, 10_000, DEFAULT_SETTINGS.fixedLocation.accuracy),
    },
    siteRules,
    noiseCache: input.noiseCache && typeof input.noiseCache === 'object'
      ? input.noiseCache
      : {},
  };
}

export function resolvePolicy(settingsInput, hostnameInput) {
  const settings = normalizeSettings(settingsInput);
  if (!settings.enabled) {
    return {
      mode: 'real',
      radius: settings.defaultRadius,
      cacheMinutes: settings.defaultCacheMinutes,
      source: 'disabled',
    };
  }

  const hostname = normalizeHostname(hostnameInput);
  const rule = settings.siteRules[hostname];

  return {
    mode: rule?.mode || settings.defaultMode,
    radius: rule?.radius ?? settings.defaultRadius,
    cacheMinutes: rule?.cacheMinutes ?? settings.defaultCacheMinutes,
    source: rule ? 'site' : 'default',
  };
}
