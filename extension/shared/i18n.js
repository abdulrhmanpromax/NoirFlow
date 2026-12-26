/**
 * NoirFlow — Runtime Localization Engine (English LTR / Arabic RTL)
 * Loads local JSON bundles from extension/locales/*.json (zero external requests).
 */
(function (root) {
  'use strict';

  const bundles = {};
  let currentLang = 'en';

  function detectSystemLang() {
    try {
      const api = root.NoirFlowConfig && root.NoirFlowConfig.getApi();
      const uiLang = api && api.i18n && typeof api.i18n.getUILanguage === 'function' ? api.i18n.getUILanguage() : '';
      const navLang = uiLang || (typeof navigator !== 'undefined' ? navigator.language || navigator.userLanguage : '') || 'en';
      return navLang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
    } catch (_err) {
      return 'en';
    }
  }

  function resolveLang(pref) {
    if (pref === 'ar') return 'ar';
    if (pref === 'en') return 'en';
    return detectSystemLang();
  }

  async function loadBundle(lang) {
    const target = lang === 'ar' ? 'ar' : 'en';
    if (bundles[target]) return bundles[target];
    try {
      const api = root.NoirFlowConfig && root.NoirFlowConfig.getApi();
      const url =
        api && api.runtime && typeof api.runtime.getURL === 'function'
          ? api.runtime.getURL(`locales/${target}.json`)
          : `../locales/${target}.json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      bundles[target] = json;
      return json;
    } catch (_err) {
      if (target !== 'en') return loadBundle('en');
      return {};
    }
  }

  function lookup(obj, path) {
    if (!obj || !path) return undefined;
    const parts = path.split('.');
    let cur = obj;
    for (const part of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, part)) {
        cur = cur[part];
      } else {
        return undefined;
      }
    }
    return cur;
  }

  function t(key, fallback) {
    const val = lookup(bundles[currentLang], key);
    if (typeof val === 'string') return val;
    const enVal = lookup(bundles.en, key);
    if (typeof enVal === 'string') return enVal;
    return fallback !== undefined ? fallback : key;
  }

  function applyDirection(lang) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const isRtl = lang === 'ar';
    document.documentElement.lang = isRtl ? 'ar' : 'en';
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }

  function applyToDom(container) {
    const scope = container || (typeof document !== 'undefined' ? document : null);
    if (!scope) return;

    scope.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key, el.textContent);
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key, el.getAttribute('placeholder') || ''));
    });

    scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key, el.getAttribute('title') || ''));
    });

    scope.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) el.setAttribute('aria-label', t(key, el.getAttribute('aria-label') || ''));
    });
  }

  async function init(langPref) {
    const resolved = resolveLang(langPref);
    // Load English fallback too for zero missing labels
    await Promise.all([loadBundle('en'), loadBundle(resolved)]);
    currentLang = resolved;
    applyDirection(resolved);
    applyToDom();
    return resolved;
  }

  async function setLanguage(langPref) {
    return init(langPref);
  }

  root.NoirFlowI18n = {
    init,
    setLanguage,
    t,
    getLang: () => currentLang,
    isRtl: () => currentLang === 'ar',
    resolveLang,
    applyToDom
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
