import assert from 'node:assert/strict';
import test from 'node:test';

function installGlobals({ storageGet } = {}) {
  const listeners = new Map();
  const posted = [];
  const windowMock = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    postMessage(message) {
      posted.push(message);
    },
  };

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: windowMock,
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      geolocation: {
        getCurrentPosition() {},
        watchPosition() { return 42; },
        clearWatch() {},
      },
    },
  });
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: { hostname: 'example.com' },
  });
  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      storage: {
        local: {
          get: storageGet || (async () => ({})),
          set: async () => {},
        },
      },
    },
  });

  return { listeners, posted, windowMock };
}

test('watchPosition returns a numeric handle and clearWatch accepts it', async () => {
  const { posted } = installGlobals();
  await import(`../src/main.js?test=${Date.now()}`);

  const handle = navigator.geolocation.watchPosition(() => {});
  navigator.geolocation.clearWatch(handle);

  assert.equal(typeof handle, 'number');
  assert.equal(posted[0].action, 'watch');
  assert.equal(posted[1].action, 'clear');
  assert.equal(posted[1].id, posted[0].id);
});

test('bridge reports internal failures instead of leaving getCurrentPosition pending', async () => {
  const { listeners, posted, windowMock } = installGlobals({
    storageGet: async () => {
      throw new Error('storage unavailable');
    },
  });
  await import(`../src/bridge.js?test=${Date.now()}`);

  listeners.get('message')({
    source: windowMock,
    data: {
      channel: '__LOCATION_PRIVACY_GUARD__',
      source: 'page',
      action: 'get',
      id: 'request-1',
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(posted.at(-1), {
    channel: '__LOCATION_PRIVACY_GUARD__',
    source: 'extension',
    kind: 'once',
    id: 'request-1',
    ok: false,
    error: { code: 2, message: '位置隐私卫士暂时无法处理定位请求' },
  });
});
