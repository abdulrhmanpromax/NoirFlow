/**
 * NoirFlow — Shared Configuration, Themes, Defaults & Storage Helpers
 * Zero external dependencies. Safe for content scripts, service worker, popup, and options.
 * Uses `browser.*` Promise APIs with compatibility guards for Safari MV3 & Chromium.
 */
(function (root) {
  'use strict';

  if (typeof globalThis !== 'undefined' && !globalThis.browser && globalThis.chrome) {
    globalThis.browser = globalThis.chrome;
  }

  if (root.NoirFlowConfig) return;

  const APP_CONFIG = {
    name: 'NoirFlow',
    version: '1.0.0',
    storageKey: 'noirflow_state_v1',
    cacheKey: '__noirflow_shield_cache_v1__',
    shortcutLabel: '⌥⇧D',
    bundleId: 'com.noirflow.safari',
    extensionBundleId: 'com.noirflow.safari.extension'
  };

  const BUILTIN_THEMES = {
    charcoal: {
      id: 'charcoal',
      labelKey: 'themes.charcoal',
      bg: '#121214',
      surface: '#1C1C1F',
      surfaceElevated: '#26262B',
      text: '#EAEAEF',
      textMuted: '#A7A7B3',
      border: '#34343C',
      accent: '#7C9CFF'
    },
    oled: {
      id: 'oled',
      labelKey: 'themes.oled',
      bg: '#000000',
      surface: '#121212',
      surfaceElevated: '#1D1D20',
      text: '#F2F2F7',
      textMuted: '#A8A8B3',
      border: '#2E2E33',
      accent: '#64D2FF'
    },
    midnight: {
      id: 'midnight',
      labelKey: 'themes.midnight',
      bg: '#0F172A',
      surface: '#1E293B',
      surfaceElevated: '#273549',
      text: '#E2E8F0',
      textMuted: '#9FB0C7',
      border: '#384A63',
      accent: '#7DD3FC'
    },
    sepia: {
      id: 'sepia',
      labelKey: 'themes.sepia',
      bg: '#1A1714',
      surface: '#26221D',
      surfaceElevated: '#312C25',
      text: '#E8DFD5',
      textMuted: '#B7AA9C',
      border: '#443C33',
      accent: '#E0A86D'
    }
  };

  const DEFAULT_CUSTOM_THEME = {
    id: 'custom',
    labelKey: 'themes.custom',
    bg: '#14161B',
    surface: '#1F232B',
    surfaceElevated: '#2A2F3A',
    text: '#ECEFF4',
    textMuted: '#ABB4C2',
    border: '#383F4D',
    accent: '#88C0D0'
  };

  const DEFAULT_SETTINGS = {
    globalMode: 'auto', // 'auto' | 'on' | 'off' | 'scheduled'
    activeThemeId: 'charcoal',
    engine: 'dynamic', // 'dynamic' | 'filter'
    imageDimming: 92, // 50..100
    brightenOnHover: true,
    contrast: 100, // 80..130
    brightness: 100, // 80..120
    scheduleStart: '20:00',
    scheduleEnd: '07:00',
    language: 'auto', // 'auto' | 'en' | 'ar'
    respectNativeDark: true,
    rescueLogos: true
  };

  const DEFAULT_STATE = {
    schemaVersion: 1,
    settings: { ...DEFAULT_SETTINGS },
    customTheme: { ...DEFAULT_CUSTOM_THEME },
    sites: {} // { [hostname]: { mode, themeId, engine, forceDark, imageDimming, contrast, brightness, updatedAt } }
  };

  /**
   * Returns a normalized WebExtension API object using `browser.*` first, falling back to `chrome.*`.
   */
  function getApi() {
    if (typeof globalThis.browser !== 'undefined' && globalThis.browser && globalThis.browser.runtime) {
      return globalThis.browser;
    }
    if (typeof globalThis.chrome !== 'undefined' && globalThis.chrome && globalThis.chrome.runtime) {
      return globalThis.chrome;
    }
    return null;
  }

  /**
   * Safely wraps storage.local.get for both Promise-based Safari/Firefox and callback-based Chrome.
   */
  function storageGet(keys) {
    const api = getApi();
    if (!api || !api.storage || !api.storage.local) {
      return Promise.resolve({});
    }
    try {
      const maybePromise = api.storage.local.get(keys);
      if (maybePromise && typeof maybePromise.then === 'function') {
        return maybePromise.catch(() => ({}));
      }
      return new Promise((resolve) => {
        try {
          api.storage.local.get(keys, (res) => {
            if (api.runtime && api.runtime.lastError) {
              resolve({});
            } else {
              resolve(res || {});
            }
          });
        } catch (_err) {
          resolve({});
        }
      });
    } catch (_err) {
      return Promise.resolve({});
    }
  }

  function storageSet(obj) {
    const api = getApi();
    if (!api || !api.storage || !api.storage.local) {
      return Promise.resolve(false);
    }
    try {
      const maybePromise = api.storage.local.set(obj);
      if (maybePromise && typeof maybePromise.then === 'function') {
        return maybePromise.then(() => true).catch(() => false);
      }
      return new Promise((resolve) => {
        try {
          api.storage.local.set(obj, () => {
            resolve(!(api.runtime && api.runtime.lastError));
          });
        } catch (_err) {
          resolve(false);
        }
      });
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function isValidHex(hex) {
    return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
  }

  function shiftHexLightness(hex, deltaPercent) {
    if (!isValidHex(hex)) return '#26262B';
    const raw = hex.slice(1);
    let r = parseInt(raw.slice(0, 2), 16) / 255;
    let g = parseInt(raw.slice(2, 4), 16) / 255;
    let b = parseInt(raw.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    let l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    l = Math.min(1, Math.max(0, l + deltaPercent / 100));
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function sanitizeHex(hex, fallback) {
    return isValidHex(hex) ? hex.trim().toUpperCase() : fallback;
  }

  function normalizeHostname(input) {
    if (!input || typeof input !== 'string') return '';
    let value = input.trim().toLowerCase();
    if (!value) return '';
    try {
      if (value.includes('://')) {
        const parsed = new URL(value);
        if (parsed.protocol === 'file:') return 'local-file';
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
        value = parsed.hostname;
      }
    } catch (_err) {
      return '';
    }
    value = value.replace(/^\[|\]$/g, '');
    if (value.includes('/')) value = value.split('/')[0];
    if (value.includes(':')) value = value.split(':')[0];
    value = value.replace(/^www\./, '');
    if (!value || /\s/.test(value) || value.startsWith('.') || value.endsWith('.')) return '';
    return value;
  }

  function isRestrictedUrl(url) {
    if (!url || typeof url !== 'string') return true;
    const lower = url.trim().toLowerCase();
    if (!lower) return true;
    if (
      lower.startsWith('about:') ||
      lower.startsWith('safari:') ||
      lower.startsWith('safari-extension:') ||
      lower.startsWith('safari-web-extension:') ||
      lower.startsWith('webkit:') ||
      lower.startsWith('chrome:') ||
      lower.startsWith('chrome-extension:') ||
      lower.startsWith('moz-extension:') ||
      lower.startsWith('edge:') ||
      lower.startsWith('brave:') ||
      lower.startsWith('opera:') ||
      lower.startsWith('vivaldi:') ||
      lower.startsWith('view-source:') ||
      lower.startsWith('devtools:') ||
      lower.startsWith('resource:') ||
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('blob:') ||
      lower.startsWith('favorites:') ||
      lower.startsWith('topsites:') ||
      lower.startsWith('history:')
    ) {
      return true;
    }
    // Plain PDF viewer tabs cannot be reliably themed by content scripts in Safari
    try {
      const parsed = new URL(url);
      if (parsed.pathname && parsed.pathname.toLowerCase().endsWith('.pdf')) {
        return true;
      }
    } catch (_err) {
      return true;
    }
    return false;
  }

  function sanitizeTime(value, fallback) {
    if (typeof value !== 'string') return fallback;
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    return match ? `${match[1]}:${match[2]}` : fallback;
  }

  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawSettings = src.settings && typeof src.settings === 'object' ? src.settings : {};
    const rawCustom = src.customTheme && typeof src.customTheme === 'object' ? src.customTheme : {};
    const rawSites = src.sites && typeof src.sites === 'object' ? src.sites : {};

    const validModes = new Set(['auto', 'on', 'off', 'scheduled']);
    const validEngines = new Set(['dynamic', 'filter']);
    const validLangs = new Set(['auto', 'en', 'ar']);
    const validSiteModes = new Set(['follow', 'on', 'off']);

    const bg = sanitizeHex(rawCustom.bg, DEFAULT_CUSTOM_THEME.bg);
    const surface = sanitizeHex(rawCustom.surface, DEFAULT_CUSTOM_THEME.surface);
    const text = sanitizeHex(rawCustom.text, DEFAULT_CUSTOM_THEME.text);
    const accent = sanitizeHex(rawCustom.accent, DEFAULT_CUSTOM_THEME.accent);

    const customTheme = {
      id: 'custom',
      labelKey: 'themes.custom',
      bg,
      surface,
      surfaceElevated: isValidHex(rawCustom.surfaceElevated)
        ? rawCustom.surfaceElevated.toUpperCase()
        : shiftHexLightness(surface, 6),
      text,
      textMuted: isValidHex(rawCustom.textMuted)
        ? rawCustom.textMuted.toUpperCase()
        : shiftHexLightness(text, -22),
      border: isValidHex(rawCustom.border)
        ? rawCustom.border.toUpperCase()
        : shiftHexLightness(surface, 13),
      accent
    };

    const validThemeIds = new Set([...Object.keys(BUILTIN_THEMES), 'custom']);
    const settings = {
      globalMode: validModes.has(rawSettings.globalMode) ? rawSettings.globalMode : DEFAULT_SETTINGS.globalMode,
      activeThemeId: validThemeIds.has(rawSettings.activeThemeId)
        ? rawSettings.activeThemeId
        : DEFAULT_SETTINGS.activeThemeId,
      engine: validEngines.has(rawSettings.engine) ? rawSettings.engine : DEFAULT_SETTINGS.engine,
      imageDimming: Math.round(clamp(rawSettings.imageDimming, 50, 100, DEFAULT_SETTINGS.imageDimming)),
      brightenOnHover:
        typeof rawSettings.brightenOnHover === 'boolean'
          ? rawSettings.brightenOnHover
          : DEFAULT_SETTINGS.brightenOnHover,
      contrast: Math.round(clamp(rawSettings.contrast, 80, 130, DEFAULT_SETTINGS.contrast)),
      brightness: Math.round(clamp(rawSettings.brightness, 80, 120, DEFAULT_SETTINGS.brightness)),
      scheduleStart: sanitizeTime(rawSettings.scheduleStart, DEFAULT_SETTINGS.scheduleStart),
      scheduleEnd: sanitizeTime(rawSettings.scheduleEnd, DEFAULT_SETTINGS.scheduleEnd),
      language: validLangs.has(rawSettings.language) ? rawSettings.language : DEFAULT_SETTINGS.language,
      respectNativeDark:
        typeof rawSettings.respectNativeDark === 'boolean'
          ? rawSettings.respectNativeDark
          : DEFAULT_SETTINGS.respectNativeDark,
      rescueLogos:
        typeof rawSettings.rescueLogos === 'boolean' ? rawSettings.rescueLogos : DEFAULT_SETTINGS.rescueLogos
    };

    const sites = {};
    for (const [key, rule] of Object.entries(rawSites)) {
      const host = normalizeHostname(key);
      if (!host || !rule || typeof rule !== 'object') continue;
      const cleaned = {};
      if (validSiteModes.has(rule.mode)) cleaned.mode = rule.mode;
      else cleaned.mode = 'follow';
      if (rule.themeId && validThemeIds.has(rule.themeId)) cleaned.themeId = rule.themeId;
      if (rule.engine && validEngines.has(rule.engine)) cleaned.engine = rule.engine;
      if (typeof rule.forceDark === 'boolean') cleaned.forceDark = rule.forceDark;
      if (rule.imageDimming !== undefined && rule.imageDimming !== null && rule.imageDimming !== '') {
        cleaned.imageDimming = Math.round(clamp(rule.imageDimming, 50, 100, settings.imageDimming));
      }
      if (rule.contrast !== undefined && rule.contrast !== null && rule.contrast !== '') {
        cleaned.contrast = Math.round(clamp(rule.contrast, 80, 130, settings.contrast));
      }
      if (rule.brightness !== undefined && rule.brightness !== null && rule.brightness !== '') {
        cleaned.brightness = Math.round(clamp(rule.brightness, 80, 120, settings.brightness));
      }
      cleaned.updatedAt = Number.isFinite(Number(rule.updatedAt)) ? Number(rule.updatedAt) : Date.now();
      sites[host] = cleaned;
    }

    return { schemaVersion: 1, settings, customTheme, sites };
  }

  // Serializes writes per execution context to eliminate storage.local read-modify-write races.
  let writeChain = Promise.resolve();

  function loadState() {
    return storageGet(APP_CONFIG.storageKey).then((res) => {
      return normalizeState(res && res[APP_CONFIG.storageKey]);
    });
  }

  function saveState(nextState) {
    const normalized = normalizeState(nextState);
    const task = writeChain.then(() => storageSet({ [APP_CONFIG.storageKey]: normalized }).then(() => normalized));
    writeChain = task.catch(() => {});
    return task;
  }

  function updateState(mutator) {
    const task = writeChain.then(async () => {
      const current = await loadState();
      const draft = JSON.parse(JSON.stringify(current));
      const result = mutator(draft) || draft;
      const normalized = normalizeState(result);
      await storageSet({ [APP_CONFIG.storageKey]: normalized });
      return normalized;
    });
    writeChain = task.catch(() => {});
    return task;
  }

  function isWithinSchedule(startStr, endStr, dateObj) {
    const now = dateObj || new Date();
    const parseMins = (s, fb) => {
      const valid = sanitizeTime(s, fb);
      const [h, m] = valid.split(':').map(Number);
      return h * 60 + m;
    };
    const start = parseMins(startStr, '20:00');
    const end = parseMins(endStr, '07:00');
    const cur = now.getHours() * 60 + now.getMinutes();
    if (start === end) return true;
    if (start < end) {
      return cur >= start && cur < end;
    }
    // Overnight window (e.g., 20:00 -> 07:00)
    return cur >= start || cur < end;
  }

  function resolveTheme(state, themeId) {
    const id = themeId || (state && state.settings && state.settings.activeThemeId) || 'charcoal';
    if (id === 'custom') {
      return (state && state.customTheme) || DEFAULT_CUSTOM_THEME;
    }
    return BUILTIN_THEMES[id] || BUILTIN_THEMES.charcoal;
  }

  /**
   * Computes effective runtime config for a specific hostname.
   */
  function resolveSiteConfig(state, hostname, systemPrefersDark) {
    const s = normalizeState(state);
    const host = normalizeHostname(hostname);
    const rule = host && s.sites[host] ? s.sites[host] : null;
    const siteMode = rule && rule.mode ? rule.mode : 'follow';

    let globalActive = false;
    let reason = 'autoOff';
    if (s.settings.globalMode === 'on') {
      globalActive = true;
      reason = 'active';
    } else if (s.settings.globalMode === 'off') {
      globalActive = false;
      reason = 'paused';
    } else if (s.settings.globalMode === 'scheduled') {
      globalActive = isWithinSchedule(s.settings.scheduleStart, s.settings.scheduleEnd);
      reason = globalActive ? 'active' : 'scheduledOff';
    } else {
      globalActive = Boolean(systemPrefersDark);
      reason = globalActive ? 'active' : 'autoOff';
    }

    let shouldEnable = globalActive;
    if (siteMode === 'on') {
      shouldEnable = true;
      reason = 'active';
    } else if (siteMode === 'off') {
      shouldEnable = false;
      reason = 'paused';
    }

    const themeId = (rule && rule.themeId) || s.settings.activeThemeId;
    const theme = resolveTheme(s, themeId);
    const engine = (rule && rule.engine) || s.settings.engine;
    const forceDark = Boolean(rule && rule.forceDark);
    const imageDimming = rule && rule.imageDimming !== undefined ? rule.imageDimming : s.settings.imageDimming;
    const contrast = rule && rule.contrast !== undefined ? rule.contrast : s.settings.contrast;
    const brightness = rule && rule.brightness !== undefined ? rule.brightness : s.settings.brightness;

    return {
      hostname: host,
      hasRule: Boolean(rule),
      rule,
      siteMode,
      enabled: shouldEnable,
      reason,
      themeId,
      theme,
      engine,
      forceDark,
      respectNativeDark: s.settings.respectNativeDark,
      rescueLogos: s.settings.rescueLogos,
      imageDimming,
      brightenOnHover: s.settings.brightenOnHover,
      contrast,
      brightness
    };
  }

  root.NoirFlowConfig = {
    APP_CONFIG,
    BUILTIN_THEMES,
    DEFAULT_CUSTOM_THEME,
    DEFAULT_SETTINGS,
    DEFAULT_STATE,
    getApi,
    storageGet,
    storageSet,
    loadState,
    saveState,
    updateState,
    normalizeState,
    normalizeHostname,
    isRestrictedUrl,
    isWithinSchedule,
    resolveTheme,
    resolveSiteConfig,
    shiftHexLightness,
    isValidHex,
    clamp
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
