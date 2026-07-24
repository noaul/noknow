import { DEFAULT_SETTINGS, normalizeSettings, resolvePolicy } from './core/settings.js';
import { protectPosition, publicProtectionResult } from './core/protect.js';

const CHANNEL = '__LOCATION_PRIVACY_GUARD__';
const nativeGeo = navigator.geolocation;
const nativeGet = nativeGeo?.getCurrentPosition?.bind(nativeGeo);
const nativeWatch = nativeGeo?.watchPosition?.bind(nativeGeo);
const nativeClear = nativeGeo?.clearWatch?.bind(nativeGeo);
const watchHandles = new Map();

function post(message) {
  window.postMessage({
    channel: CHANNEL,
    source: 'extension',
    ...message,
  }, '*');
}

function cloneError(error) {
  return {
    code: Number(error?.code) || 2,
    message: String(error?.message || '无法获取位置'),
  };
}

function internalError(kind, id) {
  post({
    kind,
    id,
    ok: false,
    error: { code: 2, message: '位置隐私卫士暂时无法处理定位请求' },
  });
}

function clonePosition(position) {
  return {
    coords: {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      altitude: position.coords.altitude,
      altitudeAccuracy: position.coords.altitudeAccuracy,
      heading: position.coords.heading,
      speed: position.coords.speed,
    },
    timestamp: position.timestamp,
  };
}

async function getSettings() {
  const data = await chrome.storage.local.get('settings');
  return normalizeSettings(data.settings || DEFAULT_SETTINGS);
}

async function protect(settings, position) {
  const result = protectPosition({
    settings,
    hostname: location.hostname,
    position,
    now: Date.now(),
  });

  if (result.nextSettings.noiseCache !== settings.noiseCache) {
    await chrome.storage.local.set({ settings: result.nextSettings });
  }

  return result;
}

async function resolveWithoutNative(settings) {
  const policy = resolvePolicy(settings, location.hostname);
  if (policy.mode === 'fixed' || policy.mode === 'deny') {
    return protect(settings, null);
  }
  return null;
}

async function handleGet(message) {
  const settings = await getSettings();
  const immediate = await resolveWithoutNative(settings);
  if (immediate) {
    post({ kind: 'once', id: message.id, ...publicProtectionResult(immediate) });
    return;
  }

  if (!nativeGet) {
    post({ kind: 'once', id: message.id, ok: false, error: { code: 2, message: '浏览器不支持定位 API' } });
    return;
  }

  nativeGet(async (position) => {
    const result = await protect(await getSettings(), clonePosition(position));
    post({ kind: 'once', id: message.id, ...publicProtectionResult(result) });
  }, (error) => {
    post({ kind: 'once', id: message.id, ok: false, error: cloneError(error) });
  }, message.options);
}

async function handleWatch(message) {
  const settings = await getSettings();
  const immediate = await resolveWithoutNative(settings);
  if (immediate) {
    post({ kind: 'watch', id: message.id, ...publicProtectionResult(immediate) });
    watchHandles.set(message.id, null);
    return;
  }

  if (!nativeWatch) {
    post({ kind: 'watch', id: message.id, ok: false, error: { code: 2, message: '浏览器不支持定位 API' } });
    return;
  }

  const nativeId = nativeWatch(async (position) => {
    const result = await protect(await getSettings(), clonePosition(position));
    post({ kind: 'watch', id: message.id, ...publicProtectionResult(result) });
  }, (error) => {
    post({ kind: 'watch', id: message.id, ok: false, error: cloneError(error) });
  }, message.options);
  watchHandles.set(message.id, nativeId);
}

function handleClear(message) {
  const nativeId = watchHandles.get(message.id);
  if (nativeId !== null && nativeId !== undefined && nativeClear) nativeClear(nativeId);
  watchHandles.delete(message.id);
}

window.addEventListener('message', (event) => {
  const message = event.data;
  if (event.source !== window || message?.channel !== CHANNEL || message.source !== 'page') return;

  if (message.action === 'get') handleGet(message).catch(() => internalError('once', message.id));
  if (message.action === 'watch') handleWatch(message).catch(() => internalError('watch', message.id));
  if (message.action === 'clear') handleClear(message);
});
