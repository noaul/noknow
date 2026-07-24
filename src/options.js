import * as L from 'leaflet';
import { normalizeMapPoint } from './core/fixed-map.js';
import { DEFAULT_SETTINGS, normalizeSettings } from './core/settings.js';

const modeLabels = { fuzzy: '模糊', fixed: '固定', real: '真实', deny: '拒绝' };
const cityPresets = [
  { name: '上海', latitude: 31.23, longitude: 121.47 },
  { name: '北京', latitude: 39.9042, longitude: 116.4074 },
  { name: '新加坡', latitude: 1.3521, longitude: 103.8198 },
  { name: '东京', latitude: 35.6762, longitude: 139.6503 },
  { name: '伦敦', latitude: 51.5072, longitude: -0.1276 },
  { name: '纽约', latitude: 40.7128, longitude: -74.006 },
];

const elements = {
  navButtons: [...document.querySelectorAll('[data-section]')],
  sections: [...document.querySelectorAll('.settings-section')],
  saveStatus: document.querySelector('#save-status'),
  enabled: document.querySelector('#enabled'),
  modeButtons: [...document.querySelectorAll('#default-mode [data-mode]')],
  radius: document.querySelector('#default-radius'),
  radiusValue: document.querySelector('#default-radius-value'),
  cacheMinutes: document.querySelector('#cache-minutes'),
  clearCache: document.querySelector('#clear-cache'),
  cityPresets: document.querySelector('#city-presets'),
  fixedMap: document.querySelector('#fixed-map'),
  mapCoordinate: document.querySelector('#map-coordinate'),
  fixedForm: document.querySelector('#fixed-form'),
  latitude: document.querySelector('#latitude'),
  longitude: document.querySelector('#longitude'),
  accuracy: document.querySelector('#accuracy'),
  useCurrent: document.querySelector('#use-current'),
  siteEmpty: document.querySelector('#site-empty'),
  siteTableWrap: document.querySelector('#site-table-wrap'),
  siteTable: document.querySelector('#site-table'),
  exportSettings: document.querySelector('#export-settings'),
  importSettings: document.querySelector('#import-settings'),
  importFile: document.querySelector('#import-file'),
  resetSettings: document.querySelector('#reset-settings'),
};

let settings = normalizeSettings(DEFAULT_SETTINGS);
let statusTimer;
let fixedMap;
let fixedMarker;

const mapBounds = L.latLngBounds([[-90, -180], [90, 180]]);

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

function showStatus(text, isError = false) {
  clearTimeout(statusTimer);
  elements.saveStatus.textContent = text;
  elements.saveStatus.classList.toggle('is-error', isError);
  elements.saveStatus.classList.add('is-visible');
  statusTimer = setTimeout(() => elements.saveStatus.classList.remove('is-visible'), 1800);
}

function radiusLabel(value) {
  return value >= 1000 ? `${(value / 1000).toFixed(value % 1000 ? 1 : 0)} 公里` : `${value} 米`;
}

function inputMapPoint() {
  return normalizeMapPoint({
    latitude: elements.latitude.value,
    longitude: elements.longitude.value,
  }, settings.fixedLocation);
}

function updateMapPoint(pointInput, { move = false, zoom } = {}) {
  const point = normalizeMapPoint(pointInput, settings.fixedLocation);
  elements.latitude.value = point.latitude.toFixed(6);
  elements.longitude.value = point.longitude.toFixed(6);
  elements.mapCoordinate.textContent = `${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`;

  if (fixedMarker) fixedMarker.setLatLng([point.latitude, point.longitude]);
  if (fixedMap && move) {
    fixedMap.setView(
      [point.latitude, point.longitude],
      zoom ?? Math.max(fixedMap.getZoom(), 3),
      { animate: false },
    );
  }
  return point;
}

function initializeFixedMap() {
  if (fixedMap) return;

  fixedMap = L.map(elements.fixedMap, {
    crs: L.CRS.Simple,
    attributionControl: false,
    maxBounds: mapBounds,
    maxBoundsViscosity: 1,
    minZoom: 0,
    maxZoom: 7,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    zoomControl: true,
  });
  L.imageOverlay('assets/world-map.png', mapBounds, {
    interactive: false,
  }).addTo(fixedMap);
  fixedMarker = L.circleMarker([0, 0], {
    radius: 8,
    weight: 3,
    color: '#ffffff',
    fillColor: '#16766a',
    fillOpacity: 1,
  }).addTo(fixedMap);
  fixedMap.fitBounds(mapBounds, { animate: false, padding: [4, 4] });
  fixedMap.on('click', ({ latlng }) => {
    updateMapPoint({ latitude: latlng.lat, longitude: latlng.lng });
  });
  elements.fixedMap.addEventListener('keydown', (event) => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    const center = fixedMap.getCenter();
    updateMapPoint({ latitude: center.lat, longitude: center.lng });
  });
  updateMapPoint(settings.fixedLocation);
}

async function persist(message = '设置已保存') {
  try {
    const response = await send({ action: 'settings:set', settings });
    settings = normalizeSettings(response.settings);
    render();
    showStatus(message);
  } catch {
    showStatus('保存失败，请重试', true);
  }
}

function showSection(name) {
  const sectionName = elements.sections.some((section) => section.id === name) ? name : 'general';
  for (const section of elements.sections) section.hidden = section.id !== sectionName;
  for (const button of elements.navButtons) button.classList.toggle('is-active', button.dataset.section === sectionName);
  if (location.hash !== `#${sectionName}`) history.replaceState(null, '', `#${sectionName}`);
  if (sectionName === 'fixed') {
    initializeFixedMap();
    requestAnimationFrame(() => {
      fixedMap.invalidateSize(false);
      updateMapPoint(inputMapPoint());
    });
  }
}

function renderSites() {
  const rules = Object.entries(settings.siteRules).sort(([a], [b]) => a.localeCompare(b));
  elements.siteEmpty.hidden = rules.length > 0;
  elements.siteTableWrap.hidden = rules.length === 0;
  elements.siteTable.replaceChildren();

  for (const [hostname, rule] of rules) {
    const row = document.createElement('tr');
    const hostCell = document.createElement('td');
    const modeCell = document.createElement('td');
    const radiusCell = document.createElement('td');
    const actionCell = document.createElement('td');
    const tag = document.createElement('span');
    const deleteButton = document.createElement('button');
    const deleteIcon = document.createElement('img');

    hostCell.textContent = hostname;
    tag.className = 'mode-tag';
    tag.textContent = modeLabels[rule.mode] || rule.mode;
    modeCell.append(tag);
    radiusCell.textContent = rule.mode === 'fuzzy' ? radiusLabel(rule.radius ?? settings.defaultRadius) : '—';
    deleteButton.className = 'delete-rule';
    deleteButton.type = 'button';
    deleteButton.title = `删除 ${hostname} 的规则`;
    deleteButton.setAttribute('aria-label', deleteButton.title);
    deleteIcon.src = 'icons/trash-2.svg';
    deleteIcon.alt = '';
    deleteButton.append(deleteIcon);
    deleteButton.addEventListener('click', async () => {
      delete settings.siteRules[hostname];
      await persist('站点规则已删除');
    });
    actionCell.append(deleteButton);
    row.append(hostCell, modeCell, radiusCell, actionCell);
    elements.siteTable.append(row);
  }
}

function render() {
  elements.enabled.checked = settings.enabled;
  elements.radius.value = String(settings.defaultRadius);
  elements.radiusValue.textContent = radiusLabel(settings.defaultRadius);
  elements.cacheMinutes.value = String(settings.defaultCacheMinutes);
  elements.latitude.value = String(settings.fixedLocation.latitude);
  elements.longitude.value = String(settings.fixedLocation.longitude);
  elements.accuracy.value = String(settings.fixedLocation.accuracy);
  updateMapPoint(settings.fixedLocation);

  for (const button of elements.modeButtons) {
    button.setAttribute('aria-checked', String(button.dataset.mode === settings.defaultMode));
  }
  renderSites();
}

for (const button of elements.navButtons) {
  button.addEventListener('click', () => showSection(button.dataset.section));
}
window.addEventListener('hashchange', () => showSection(location.hash.slice(1)));

elements.enabled.addEventListener('change', async () => {
  settings.enabled = elements.enabled.checked;
  await persist();
});

for (const button of elements.modeButtons) {
  button.addEventListener('click', async () => {
    settings.defaultMode = button.dataset.mode;
    await persist();
  });
}

elements.radius.addEventListener('input', () => {
  elements.radiusValue.textContent = radiusLabel(Number(elements.radius.value));
});
elements.radius.addEventListener('change', async () => {
  settings.defaultRadius = Number(elements.radius.value);
  await persist();
});
elements.cacheMinutes.addEventListener('change', async () => {
  settings.defaultCacheMinutes = Number(elements.cacheMinutes.value);
  await persist();
});
elements.clearCache.addEventListener('click', async () => {
  settings.noiseCache = {};
  await persist('假位置缓存已清除');
});

for (const preset of cityPresets) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = preset.name;
  button.addEventListener('click', () => {
    updateMapPoint(preset, { move: true, zoom: 4 });
    elements.accuracy.value = '100';
  });
  elements.cityPresets.append(button);
}

elements.fixedForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  settings.fixedLocation = {
    latitude: Number(elements.latitude.value),
    longitude: Number(elements.longitude.value),
    accuracy: Number(elements.accuracy.value),
  };
  await persist('固定位置已保存');
});

for (const input of [elements.latitude, elements.longitude]) {
  input.addEventListener('change', () => updateMapPoint(inputMapPoint(), { move: true }));
}

elements.useCurrent.addEventListener('click', () => {
  elements.useCurrent.disabled = true;
  navigator.geolocation.getCurrentPosition((position) => {
    elements.latitude.value = position.coords.latitude.toFixed(6);
    elements.longitude.value = position.coords.longitude.toFixed(6);
    elements.accuracy.value = String(Math.max(1, Math.round(position.coords.accuracy)));
    updateMapPoint({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    }, { move: true, zoom: 5 });
    elements.useCurrent.disabled = false;
  }, (error) => {
    elements.useCurrent.disabled = false;
    showStatus(error.message || '无法读取当前位置', true);
  }, { enableHighAccuracy: true, timeout: 10_000 });
});

elements.exportSettings.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `location-privacy-settings-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showStatus('设置已导出');
});
elements.importSettings.addEventListener('click', () => elements.importFile.click());
elements.importFile.addEventListener('change', async () => {
  const [file] = elements.importFile.files;
  if (!file) return;
  try {
    settings = normalizeSettings(JSON.parse(await file.text()));
    await persist('设置已导入');
  } catch {
    showStatus('导入文件不是有效的设置 JSON', true);
  } finally {
    elements.importFile.value = '';
  }
});
elements.resetSettings.addEventListener('click', async () => {
  if (!confirm('恢复初始设置并删除全部站点规则？')) return;
  const response = await send({ action: 'settings:reset' });
  settings = normalizeSettings(response.settings);
  render();
  showStatus('已恢复初始设置');
});

render();

(async () => {
  try {
    const response = await send({ action: 'settings:get' });
    settings = normalizeSettings(response.settings);
    render();
    showSection(location.hash.slice(1));
  } catch {
    showStatus('无法读取设置，请重新加载扩展', true);
  }
})();
