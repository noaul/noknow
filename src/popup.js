import { normalizeHostname, normalizeSettings, resolvePolicy } from './core/settings.js';

const modeCopy = {
  fuzzy: '在真实位置周围加入稳定噪声，兼顾隐私和网站可用性。',
  fixed: '始终向该网站返回你设置的固定坐标。',
  real: '该网站可以获得浏览器提供的真实位置。',
  deny: '该网站的定位请求会收到权限被拒绝错误。',
};

const elements = {
  scopeLabel: document.querySelector('#scope-label'),
  hostname: document.querySelector('#hostname'),
  statusStrip: document.querySelector('#status-strip'),
  statusText: document.querySelector('#status-text'),
  masterToggle: document.querySelector('#master-toggle'),
  resetRule: document.querySelector('#reset-rule'),
  modeButtons: [...document.querySelectorAll('[data-mode]')],
  fuzzyPanel: document.querySelector('#fuzzy-panel'),
  fixedPanel: document.querySelector('#fixed-panel'),
  radius: document.querySelector('#radius'),
  radiusValue: document.querySelector('#radius-value'),
  fixedCoordinate: document.querySelector('#fixed-coordinate'),
  modeSummary: document.querySelector('#mode-summary'),
  openSettings: document.querySelector('#open-settings'),
  editFixed: document.querySelector('#edit-fixed'),
};

let settings;
let hostname = '';

function send(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else if (!response?.ok) reject(new Error(response?.error || '操作失败'));
      else resolve(response);
    });
  });
}

async function getActiveHostname() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return '';
  try {
    const url = new URL(tab.url);
    return ['http:', 'https:'].includes(url.protocol) ? normalizeHostname(url.hostname) : '';
  } catch {
    return '';
  }
}

async function persist() {
  const response = await send({ action: 'settings:set', settings });
  settings = normalizeSettings(response.settings);
  render();
}

function renderStatus(mode) {
  elements.statusStrip.classList.toggle('is-paused', !settings.enabled);
  elements.statusStrip.classList.toggle('is-deny', settings.enabled && mode === 'deny');
  elements.statusText.textContent = !settings.enabled
    ? '插件已暂停，网站将获得真实位置'
    : mode === 'deny'
      ? '当前网站的定位请求已被拒绝'
      : mode === 'real'
        ? '当前网站正在使用真实位置'
        : '当前网站的位置隐私已保护';
}

function render() {
  const policy = resolvePolicy(settings, hostname);
  const hasSiteRule = Boolean(hostname && settings.siteRules[hostname]);
  const interactive = Boolean(hostname);

  elements.scopeLabel.textContent = interactive ? '当前网站规则' : '此页面不支持定位规则';
  elements.hostname.textContent = hostname || '浏览器内部页面';
  elements.masterToggle.checked = settings.enabled;
  elements.resetRule.disabled = !hasSiteRule;
  elements.radius.disabled = !interactive || !settings.enabled;
  elements.radius.value = String(policy.radius);
  elements.radiusValue.textContent = policy.radius >= 1000
    ? `${(policy.radius / 1000).toFixed(policy.radius % 1000 ? 1 : 0)} 公里`
    : `${policy.radius} 米`;
  elements.fixedCoordinate.textContent = `${settings.fixedLocation.latitude.toFixed(4)}, ${settings.fixedLocation.longitude.toFixed(4)}`;

  for (const button of elements.modeButtons) {
    const active = button.dataset.mode === policy.mode;
    button.setAttribute('aria-checked', String(active));
    button.disabled = !interactive || !settings.enabled;
  }

  elements.fuzzyPanel.hidden = policy.mode !== 'fuzzy';
  elements.fixedPanel.hidden = policy.mode !== 'fixed';
  elements.modeSummary.textContent = interactive
    ? `${modeCopy[policy.mode]}${policy.source === 'default' ? ' 当前沿用默认策略。' : ''}`
    : '普通网页打开定位功能后，可在这里为该网站设置独立规则。';
  renderStatus(policy.mode);
}

elements.masterToggle.addEventListener('change', async () => {
  settings.enabled = elements.masterToggle.checked;
  await persist();
});

for (const button of elements.modeButtons) {
  button.addEventListener('click', async () => {
    if (!hostname) return;
    settings.siteRules[hostname] = {
      ...(settings.siteRules[hostname] || {}),
      mode: button.dataset.mode,
    };
    await persist();
  });
}

elements.radius.addEventListener('input', () => {
  const value = Number(elements.radius.value);
  elements.radiusValue.textContent = value >= 1000 ? `${(value / 1000).toFixed(1)} 公里` : `${value} 米`;
});

elements.radius.addEventListener('change', async () => {
  if (!hostname) return;
  settings.siteRules[hostname] = {
    ...(settings.siteRules[hostname] || {}),
    mode: 'fuzzy',
    radius: Number(elements.radius.value),
  };
  await persist();
});

elements.resetRule.addEventListener('click', async () => {
  delete settings.siteRules[hostname];
  await persist();
});

elements.openSettings.addEventListener('click', () => send({ action: 'options:open' }));
elements.editFixed.addEventListener('click', () => {
  chrome.tabs.create({ url: `${chrome.runtime.getURL('options.html')}#fixed` });
});

(async () => {
  try {
    const [response, activeHostname] = await Promise.all([
      send({ action: 'settings:get' }),
      getActiveHostname(),
    ]);
    settings = normalizeSettings(response.settings);
    hostname = activeHostname;
    render();
  } catch {
    elements.statusStrip.classList.add('is-deny');
    elements.statusText.textContent = '无法读取插件设置，请重新加载扩展';
  }
})();
