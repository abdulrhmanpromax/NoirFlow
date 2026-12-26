/**
 * NoirFlow — Zero White Flash Pre-Paint Shield (runs at document_start)
 * Synchronously reads a fast local cache before first paint so the browser
 * never flashes a blinding white background while storage.local resolves.
 */
(function () {
  'use strict';

  const SHIELD_ID = 'noirflow-early-shield';
  const CACHE_KEY =
    (window.NoirFlowConfig && window.NoirFlowConfig.APP_CONFIG && window.NoirFlowConfig.APP_CONFIG.cacheKey) ||
    '__noirflow_shield_cache_v1__';

  if (window.__noirflowShield) return;

  function readCache() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      return data;
    } catch (_err) {
      return null;
    }
  }

  function writeCache(payload) {
    try {
      if (!window.localStorage) return;
      if (!payload) {
        window.localStorage.removeItem(CACHE_KEY);
      } else {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      }
    } catch (_err) {
      // Blocked in sandboxed iframes or strict storage contexts — ignore cleanly.
    }
  }

  function removeShield() {
    const el = document.getElementById(SHIELD_ID);
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
    if (document.documentElement) {
      document.documentElement.removeAttribute('data-noirflow-shield');
    }
  }

  function injectShield(bgHex, textHex) {
    const bg = /^#[0-9a-fA-F]{6}$/.test(bgHex || '') ? bgHex : '#121214';
    const text = /^#[0-9a-fA-F]{6}$/.test(textHex || '') ? textHex : '#EAEAEF';

    let style = document.getElementById(SHIELD_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = SHIELD_ID;
      style.setAttribute('data-noirflow', 'early-shield');
    }
    style.textContent =
      `html, body { background-color: ${bg} !important; color: ${text} !important; color-scheme: dark !important; }` +
      `html { background: ${bg} !important; }`;

    const attach = () => {
      const target = document.head || document.documentElement;
      if (target && !style.isConnected) {
        target.appendChild(style);
      }
      if (document.documentElement) {
        document.documentElement.setAttribute('data-noirflow-shield', '1');
      }
    };

    if (document.documentElement) {
      attach();
    } else {
      // Extremely rare race before root element creation in XML/XHTML documents
      const mo = new MutationObserver(() => {
        if (document.documentElement) {
          attach();
          mo.disconnect();
        }
      });
      mo.observe(document, { childList: true });
    }
  }

  function shouldShieldInitially(cache) {
    // Skip non-HTML documents (e.g. XML/SVG standalone)
    const contentType = (document.contentType || '').toLowerCase();
    if (contentType && !contentType.includes('html')) {
      return { apply: false };
    }

    if (cache) {
      if (cache.nativeDark === true && cache.forceDark !== true) {
        return { apply: false };
      }
      if (cache.enabled === false) {
        return { apply: false };
      }
      if (cache.enabled === true) {
        return { apply: true, bg: cache.bg || '#121214', text: cache.text || '#EAEAEF' };
      }
    }

    // No cache yet (first visit): gently shield only when OS is in Dark Mode
    // so users never get blinded on first navigation. observer.js retracts it
    // cleanly if global mode turns out to be Off or site is natively dark.
    const prefersDark =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (prefersDark) {
      return { apply: true, bg: '#121214', text: '#EAEAEF' };
    }
    return { apply: false };
  }

  const initialCache = readCache();
  const decision = shouldShieldInitially(initialCache);
  if (decision.apply) {
    injectShield(decision.bg, decision.text);
  }

  // Failsafe: never leave the blind shield hanging forever if engine somehow fails to mount
  const failsafeTimer = window.setTimeout(() => {
    if (
      document.documentElement &&
      document.documentElement.getAttribute('data-noirflow-shield') === '1' &&
      !document.documentElement.getAttribute('data-noirflow-engine')
    ) {
      removeShield();
    }
  }, 4000);

  window.__noirflowShield = {
    apply: injectShield,
    release: () => {
      window.clearTimeout(failsafeTimer);
      removeShield();
    },
    readCache,
    writeCache,
    isActive: () => Boolean(document.getElementById(SHIELD_ID))
  };
})();
