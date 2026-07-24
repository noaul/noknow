const CHANNEL = '__LOCATION_PRIVACY_GUARD__';
const pendingCalls = new Map();
const watchers = new Map();
const watchRequestIds = new Map();
let sequence = 0;
let watchSequence = 0;

function nextId(prefix) {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}`;
}

function request(action, payload = {}) {
  window.postMessage({
    channel: CHANNEL,
    source: 'page',
    action,
    ...payload,
  }, '*');
}

function toPosition(data) {
  return {
    coords: {
      latitude: data.coords.latitude,
      longitude: data.coords.longitude,
      accuracy: data.coords.accuracy,
      altitude: data.coords.altitude,
      altitudeAccuracy: data.coords.altitudeAccuracy,
      heading: data.coords.heading,
      speed: data.coords.speed,
    },
    timestamp: data.timestamp,
  };
}

function dispatchResult(target, message) {
  if (!target) return;
  if (message.ok) {
    if (typeof target.success === 'function') target.success(toPosition(message.position));
  } else if (typeof target.error === 'function') {
    target.error({
      code: message.error?.code || 2,
      message: message.error?.message || '无法获取位置',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    });
  }
}

window.addEventListener('message', (event) => {
  const message = event.data;
  if (event.source !== window || message?.channel !== CHANNEL || message.source !== 'extension') return;

  if (message.kind === 'once') {
    const target = pendingCalls.get(message.id);
    pendingCalls.delete(message.id);
    dispatchResult(target, message);
    return;
  }

  if (message.kind === 'watch') {
    dispatchResult(watchers.get(message.id), message);
  }
});

if (navigator.geolocation) {
  const getCurrentPosition = function getCurrentPosition(success, error, options) {
    const id = nextId('once');
    pendingCalls.set(id, { success, error });
    request('get', { id, options: options || {} });
  };

  const watchPosition = function watchPosition(success, error, options) {
    watchSequence += 1;
    const handle = watchSequence;
    const requestId = nextId('watch');
    watchers.set(requestId, { success, error });
    watchRequestIds.set(handle, requestId);
    request('watch', { id: requestId, options: options || {} });
    return handle;
  };

  const clearWatch = function clearWatch(handle) {
    const requestId = watchRequestIds.get(handle);
    if (!requestId) return;
    watchRequestIds.delete(handle);
    watchers.delete(requestId);
    request('clear', { id: requestId });
  };

  Object.defineProperties(navigator.geolocation, {
    getCurrentPosition: { configurable: true, value: getCurrentPosition },
    watchPosition: { configurable: true, value: watchPosition },
    clearWatch: { configurable: true, value: clearWatch },
  });
}
