/**
 * NoirFlow — MV3 Background Service Worker
 * Handles state initialization, per-site shortcut toggle (Alt+Shift+D),
 * badge/icon updates, schedule checks, and tab synchronization.
 */
'use strict';

try {
  if (typeof importScripts === 'function') {
    importScripts('../shared/config.js');
  }
} catch (_err) {
  // Already loaded or module environment
}

if (typeof globalThis !== 'undefined' && !globalThis.browser && globalThis.chrome) {
  globalThis.browser = globalThis.chrome;
}

const Config = globalThis.NoirFlowConfig;
const api = Config && Config.getApi();

function safeTabsQuery(queryInfo) {
  if (!api || !api.tabs || !api.tabs.query) return Promise.resolve([]);
  try {
    const res = api.tabs.query(queryInfo);
    if (res && typeof res.then === 'function') {
      return res.catch(() => []);
    }
    return new Promise((resolve) => {
      try {
        api.tabs.query(queryInfo, (tabs) => resolve(tabs || []));
      } catch (_err) {
        resolve([]);
      }
    });
  } catch (_err) {
    return Promise.resolve([]);
  }
}

function safeSendMessageToTab(tabId, message) {
  if (!api || !api.tabs || !api.tabs.sendMessage || typeof tabId !== 'number') {
    return Promise.resolve(null);
  }
  try {
    const res = api.tabs.sendMessage(tabId, message);
    if (res && typeof res.then === 'function') {
      return res.catch(() => null);
    }
    return new Promise((resolve) => {
      try {
        api.tabs.sendMessage(tabId, message, (reply) => {
          if (api.runtime && api.runtime.lastError) resolve(null);
          else resolve(reply || null);
        });
      } catch (_err) {
        resolve(null);
      }
    });
  } catch (_err) {
    return Promise.resolve(null);
  }
}

function safeActionCall(methodName, arg) {
  const action = api && (api.action || api.browserAction);
  if (!action || typeof action[methodName] !== 'function') return;
  try {
    const res = action[methodName](arg);
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch (_err) {
    // Unsupported option in this browser version
  }
}

async function updateToolbarForTab(tab) {
  if (!Config || !tab || typeof tab.id !== 'number') return;
  const state = await Config.loadState();
  const url = tab.url || '';

  if (!url || Config.isRestrictedUrl(url)) {
    safeActionCall('setIcon', {
      tabId: tab.id,
      path: {
        16: 'icons/toolbar-off-16.png',
        32: 'icons/toolbar-off-32.png'
      }
    });
    safeActionCall('setBadgeText', { tabId: tab.id, text: '' });
    return;
  }

  const host = Config.normalizeHostname(url);
  // Best-effort live query from content script; fall back to config math
  const status = await safeSendMessageToTab(tab.id, { type: 'NOIRFLOW_GET_STATUS' });
  const isActive = status
    ? Boolean(status.active)
    : Config.resolveSiteConfig(state, host, true).enabled;

  const iconSet = isActive
    ? { 16: 'icons/toolbar-dark-16.png', 32: 'icons/toolbar-dark-32.png' }
    : { 16: 'icons/toolbar-off-16.png', 32: 'icons/toolbar-off-32.png' };

  safeActionCall('setIcon', { tabId: tab.id, path: iconSet });

  if (status && status.nativeDark && !isActive) {
    safeActionCall('setBadgeBackgroundColor', { tabId: tab.id, color: '#3A3A44' });
    safeActionCall('setBadgeText', { tabId: tab.id, text: '•' });
  } else if (isActive && status && status.engine === 'filter') {
    safeActionCall('setBadgeBackgroundColor', { tabId: tab.id, color: '#4B5BFF' });
    safeActionCall('setBadgeText', { tabId: tab.id, text: 'F' });
  } else {
    safeActionCall('setBadgeText', { tabId: tab.id, text: '' });
  }
}

async function broadcastStateToTabs(state) {
  const tabs = await safeTabsQuery({});
  for (const tab of tabs) {
    if (!tab || typeof tab.id !== 'number') continue;
    if (tab.url && !Config.isRestrictedUrl(tab.url)) {
      await safeSendMessageToTab(tab.id, { type: 'NOIRFLOW_APPLY_STATE', state });
    }
    if (tab.active) {
      await updateToolbarForTab(tab);
    }
  }
}

async function toggleActiveSite() {
  if (!Config) return;
  const tabs = await safeTabsQuery({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab || !tab.url || Config.isRestrictedUrl(tab.url)) return;

  const host = Config.normalizeHostname(tab.url);
  if (!host) return;

  const status = await safeSendMessageToTab(tab.id, { type: 'NOIRFLOW_GET_STATUS' });
  const currentlyActive = Boolean(status && status.active);

  const nextState = await Config.updateState((draft) => {
    const existing = draft.sites[host] || { mode: 'follow' };
    if (currentlyActive) {
      existing.mode = 'off';
    } else {
      existing.mode = 'on';
      if (status && status.nativeDark) {
        existing.forceDark = true;
      }
    }
    existing.updatedAt = Date.now();
    draft.sites[host] = existing;
    return draft;
  });

  await safeSendMessageToTab(tab.id, { type: 'NOIRFLOW_APPLY_STATE', state: nextState });
  await updateToolbarForTab(tab);
}

function setupScheduleAlarm() {
  if (!api || !api.alarms || typeof api.alarms.create !== 'function') return;
  try {
    api.alarms.create('noirflow-schedule-tick', { periodInMinutes: 1 });
  } catch (_err) {
    // Ignore if alarms unsupported
  }
}

if (api && api.runtime) {
  if (api.runtime.onInstalled) {
    api.runtime.onInstalled.addListener(async () => {
      if (!Config) return;
      const state = await Config.loadState();
      await Config.saveState(state);
      setupScheduleAlarm();
    });
  }

  if (api.runtime.onStartup) {
    api.runtime.onStartup.addListener(() => {
      setupScheduleAlarm();
    });
  }

  if (api.runtime.onMessage) {
    api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== 'object' || !Config) return false;
      if (message.type === 'NOIRFLOW_REFRESH_BADGE') {
        safeTabsQuery({ active: true, currentWindow: true })
          .then((tabs) => (tabs[0] ? updateToolbarForTab(tabs[0]) : undefined))
          .then(() => sendResponse({ ok: true }))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }
      if (message.type === 'NOIRFLOW_TOGGLE_ACTIVE_SITE') {
        toggleActiveSite()
          .then(() => sendResponse({ ok: true }))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }
      if (message.type === 'NOIRFLOW_BROADCAST_STATE' && message.state) {
        broadcastStateToTabs(message.state)
          .then(() => sendResponse({ ok: true }))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }
      return false;
    });
  }
}

if (api && api.commands && api.commands.onCommand) {
  api.commands.onCommand.addListener((command) => {
    if (command === 'toggle-dark-mode') {
      toggleActiveSite();
    }
  });
}

if (api && api.tabs) {
  if (api.tabs.onActivated) {
    api.tabs.onActivated.addListener(async (activeInfo) => {
      if (!api.tabs.get) return;
      try {
        const res = api.tabs.get(activeInfo.tabId);
        const tab =
          res && typeof res.then === 'function'
            ? await res
            : await new Promise((resolve) => {
                api.tabs.get(activeInfo.tabId, (found) => {
                  if (api.runtime && api.runtime.lastError) resolve(null);
                  else resolve(found || null);
                });
              });
        if (tab) updateToolbarForTab(tab);
      } catch (_err) {
        // Ignore closed tabs
      }
    });
  }

  if (api.tabs.onUpdated) {
    api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' || changeInfo.url) {
        updateToolbarForTab(tab || { id: tabId, url: changeInfo.url });
      }
    });
  }
}

if (api && api.alarms && api.alarms.onAlarm) {
  api.alarms.onAlarm.addListener(async (alarm) => {
    if (!alarm || alarm.name !== 'noirflow-schedule-tick' || !Config) return;
    const state = await Config.loadState();
    if (state.settings.globalMode === 'scheduled') {
      await broadcastStateToTabs(state);
    }
  });
}

if (api && api.storage && api.storage.onChanged) {
  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !Config) return;
    if (changes[Config.APP_CONFIG.storageKey]) {
      safeTabsQuery({ active: true, currentWindow: true }).then((tabs) => {
        if (tabs[0]) updateToolbarForTab(tabs[0]);
      });
    }
  });
}

setupScheduleAlarm();
