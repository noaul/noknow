import { DEFAULT_SETTINGS, normalizeSettings } from './core/settings.js';

async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return normalizeSettings(settings || DEFAULT_SETTINGS);
}

async function setSettings(value) {
  const settings = normalizeSettings(value);
  await chrome.storage.local.set({ settings });
  await updateActionState(settings);
  return settings;
}

async function updateActionState(settingsInput) {
  const settings = normalizeSettings(settingsInput);
  await chrome.action.setBadgeBackgroundColor({ color: '#5c6664' });
  await chrome.action.setBadgeText({ text: settings.enabled ? '' : 'OFF' });
  await chrome.action.setTitle({
    title: settings.enabled ? '位置隐私卫士已启用' : '位置隐私卫士已暂停',
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  await chrome.storage.local.set({ settings });
  await updateActionState(settings);
});

chrome.runtime.onStartup.addListener(async () => {
  await updateActionState(await getSettings());
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    switch (message?.action) {
      case 'settings:get':
        sendResponse({ ok: true, settings: await getSettings() });
        return;
      case 'settings:set':
        sendResponse({ ok: true, settings: await setSettings(message.settings) });
        return;
      case 'settings:reset':
        sendResponse({ ok: true, settings: await setSettings(DEFAULT_SETTINGS) });
        return;
      case 'options:open':
        await chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
        return;
      default:
        sendResponse({ ok: false, error: 'unknown action' });
    }
  })().catch((error) => {
    sendResponse({ ok: false, error: error.message });
  });

  return true;
});
