/**
 * NoirFlow — Safari Toolbar Popup Controller
 * Native-feeling popover with instant live updates, per-site rules, and EN/AR RTL support.
 */
(function () {
  'use strict';

  if (typeof globalThis !== 'undefined' && !globalThis.browser && globalThis.chrome) {
    globalThis.browser = globalThis.chrome;
  }

  const Config = window.NoirFlowConfig;
  const I18n = window.NoirFlowI18n;
  const api = Config.getApi();

  let state = null;
  let activeTab = null;
  let hostname = '';
  let restricted = false;
  let contentStatus = null;
  let permissionMissing = false;

  const els = {
    siteHost: document.getElementById('siteHost'),
    statusPill: document.getElementById('statusPill'),
    statusText: document.getElementById('statusText'),
    siteToggle: document.getElementById('siteToggle'),
    noticeCard: document.getElementById('noticeCard'),
    noticeText: document.getElementById('noticeText'),
    controlsStack: document.getElementById('controlsStack'),
    siteModeControl: document.getElementById('siteModeControl'),
    themeSwatches: document.getElementById('themeSwatches'),
    activeThemeName: document.getElementById('activeThemeName'),
    engineControl: document.getElementById('engineControl'),
    dimSlider: document.getElementById('dimSlider'),
    dimVal: document.getElementById('dimVal'),
    contrastSlider: document.getElementById('contrastSlider'),
    contrastVal: document.getElementById('contrastVal'),
    brightnessSlider: document.getElementById('brightnessSlider'),
    brightnessVal: document.getElementById('brightnessVal'),
    forceDarkToggle: document.getElementById('forceDarkToggle'),
    resetSiteBtn: document.getElementById('resetSiteBtn'),
    langBtn: document.getElementById('langBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn')
  };

  function safeQueryActiveTab() {
    if (!api || !api.tabs || !api.tabs.query) return Promise.resolve(null);
    try {
      const res = api.tabs.query({ active: true, currentWindow: true });
      if (res && typeof res.then === 'function') {
        return res.then((tabs) => (tabs && tabs[0]) || null).catch(() => null);
      }
      return new Promise((resolve) => {
        try {
          api.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve((tabs && tabs[0]) || null));
        } catch (_err) {
          resolve(null);
        }
      });
    } catch (_err) {
      return Promise.resolve(null);
    }
  }

  function safeSendTabMessage(tabId, message) {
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

  function notifyBadgeRefresh() {
    if (!api || !api.runtime || !api.runtime.sendMessage) return;
    try {
      const res = api.runtime.sendMessage({ type: 'NOIRFLOW_REFRESH_BADGE' });
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_err) {
      // Ignore
    }
  }

  function getSystemDark() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function getThemeList() {
    return [
      Config.BUILTIN_THEMES.charcoal,
      Config.BUILTIN_THEMES.oled,
      Config.BUILTIN_THEMES.midnight,
      Config.BUILTIN_THEMES.sepia,
      state.customTheme
    ];
  }

  function renderSwatches(activeThemeId) {
    els.themeSwatches.replaceChildren();
    for (const theme of getThemeList()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn' + (theme.id === activeThemeId ? ' is-active' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(theme.id === activeThemeId));
      btn.title = I18n.t(theme.labelKey, theme.id);
      btn.dataset.themeId = theme.id;

      const chip = document.createElement('span');
      chip.className = 'swatch-chip';
      chip.style.background = `linear-gradient(135deg, ${theme.bg} 55%, ${theme.surfaceElevated || theme.surface} 100%)`;

      const dot = document.createElement('span');
      dot.className = 'swatch-dot';
      dot.style.background = theme.accent;

      chip.appendChild(dot);
      btn.appendChild(chip);

      btn.addEventListener('click', () => {
        if (restricted || !hostname) return;
        mutateSiteRule((rule) => {
          rule.themeId = theme.id;
        });
      });

      els.themeSwatches.appendChild(btn);
    }

    const activeTheme = Config.resolveTheme(state, activeThemeId);
    els.activeThemeName.textContent = I18n.t(activeTheme.labelKey, activeThemeId);
  }

  function render() {
    if (!state) return;

    els.langBtn.textContent = I18n.getLang() === 'ar' ? 'EN' : 'AR';

    if (restricted) {
      els.siteHost.textContent = I18n.t('appName');
      els.statusPill.setAttribute('data-state', 'restricted');
      els.statusText.textContent = I18n.t('status.restricted');
      els.siteToggle.checked = false;
      els.siteToggle.disabled = true;
      els.noticeCard.hidden = false;
      els.noticeText.textContent = I18n.t('popup.restrictedHint');
      els.controlsStack.hidden = true;
      els.resetSiteBtn.disabled = true;
      return;
    }

    els.controlsStack.hidden = false;
    els.siteToggle.disabled = false;
    els.resetSiteBtn.disabled = false;
    els.siteHost.textContent = hostname || I18n.t('appName');

    const cfg = Config.resolveSiteConfig(state, hostname, getSystemDark());
    const nativeDetected = Boolean(contentStatus && contentStatus.nativeDark);
    const effectiveActive = contentStatus
      ? Boolean(contentStatus.active)
      : cfg.enabled && !(nativeDetected && cfg.respectNativeDark && !cfg.forceDark);

    let pillState = 'paused';
    let pillText = I18n.t('status.paused');
    if (permissionMissing) {
      pillState = 'needsPermission';
      pillText = I18n.t('status.needsPermission');
      els.noticeCard.hidden = false;
      els.noticeText.textContent = I18n.t('popup.permissionHint');
    } else if (nativeDetected && cfg.respectNativeDark && !cfg.forceDark && cfg.enabled) {
      pillState = 'nativeDark';
      pillText = I18n.t('status.nativeDark');
      els.noticeCard.hidden = false;
      els.noticeText.textContent = I18n.t('popup.nativeDarkHint');
    } else if (effectiveActive) {
      pillState = 'active';
      pillText = I18n.t('status.active');
      els.noticeCard.hidden = true;
    } else {
      pillState = 'paused';
      pillText = I18n.t(`status.${cfg.reason}`, I18n.t('status.paused'));
      els.noticeCard.hidden = true;
    }

    els.statusPill.setAttribute('data-state', pillState);
    els.statusText.textContent = pillText;
    els.siteToggle.checked = effectiveActive;

    // Site mode segmented
    els.siteModeControl.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.mode === cfg.siteMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    // Engine segmented
    els.engineControl.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.engine === cfg.engine;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    // Theme swatches
    renderSwatches(cfg.themeId);

    // Sliders
    els.dimSlider.value = String(cfg.imageDimming);
    els.dimVal.textContent = `${cfg.imageDimming}%`;
    els.contrastSlider.value = String(cfg.contrast);
    els.contrastVal.textContent = `${cfg.contrast}%`;
    els.brightnessSlider.value = String(cfg.brightness);
    els.brightnessVal.textContent = `${cfg.brightness}%`;

    // Force toggle
    els.forceDarkToggle.checked = cfg.forceDark;
  }

  async function pushStateToActiveTab(nextState) {
    state = nextState;
    if (activeTab && typeof activeTab.id === 'number' && !restricted) {
      const reply = await safeSendTabMessage(activeTab.id, {
        type: 'NOIRFLOW_APPLY_STATE',
        state: nextState
      });
      if (reply && reply.ok) {
        contentStatus = reply;
        permissionMissing = false;
      }
    }
    notifyBadgeRefresh();
    render();
  }

  async function mutateSiteRule(mutator) {
    if (restricted || !hostname) return;
    const next = await Config.updateState((draft) => {
      if (!draft.sites[hostname]) {
        draft.sites[hostname] = { mode: 'follow' };
      }
      mutator(draft.sites[hostname], draft);
      draft.sites[hostname].updatedAt = Date.now();
      return draft;
    });
    await pushStateToActiveTab(next);
  }

  function wireEvents() {
    els.siteToggle.addEventListener('change', () => {
      if (restricted || !hostname) return;
      const wantOn = els.siteToggle.checked;
      mutateSiteRule((rule) => {
        rule.mode = wantOn ? 'on' : 'off';
        if (wantOn && contentStatus && contentStatus.nativeDark) {
          rule.forceDark = true;
        }
      });
    });

    els.siteModeControl.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn || restricted || !hostname) return;
      mutateSiteRule((rule) => {
        rule.mode = btn.dataset.mode;
      });
    });

    els.engineControl.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn || restricted || !hostname) return;
      mutateSiteRule((rule) => {
        rule.engine = btn.dataset.engine;
      });
    });

    const bindSlider = (slider, label, field) => {
      slider.addEventListener('input', () => {
        label.textContent = `${slider.value}%`;
      });
      slider.addEventListener('change', () => {
        mutateSiteRule((rule) => {
          rule[field] = Number(slider.value);
        });
      });
    };
    bindSlider(els.dimSlider, els.dimVal, 'imageDimming');
    bindSlider(els.contrastSlider, els.contrastVal, 'contrast');
    bindSlider(els.brightnessSlider, els.brightnessVal, 'brightness');

    els.forceDarkToggle.addEventListener('change', () => {
      mutateSiteRule((rule) => {
        rule.forceDark = els.forceDarkToggle.checked;
        if (rule.forceDark && rule.mode === 'off') {
          rule.mode = 'on';
        }
      });
    });

    els.resetSiteBtn.addEventListener('click', async () => {
      if (restricted || !hostname) return;
      const next = await Config.updateState((draft) => {
        delete draft.sites[hostname];
        return draft;
      });
      await pushStateToActiveTab(next);
    });

    els.langBtn.addEventListener('click', async () => {
      const nextLang = I18n.getLang() === 'ar' ? 'en' : 'ar';
      await I18n.setLanguage(nextLang);
      state = await Config.updateState((draft) => {
        draft.settings.language = nextLang;
        return draft;
      });
      render();
    });

    els.openSettingsBtn.addEventListener('click', () => {
      if (api && api.runtime && typeof api.runtime.openOptionsPage === 'function') {
        api.runtime.openOptionsPage();
      } else if (api && api.tabs && api.tabs.create && api.runtime && api.runtime.getURL) {
        api.tabs.create({ url: api.runtime.getURL('options/options.html') });
      }
      window.close();
    });
  }

  async function init() {
    state = await Config.loadState();
    await I18n.init(state.settings.language);
    wireEvents();

    activeTab = await safeQueryActiveTab();
    const url = (activeTab && activeTab.url) || '';
    if (!url || Config.isRestrictedUrl(url)) {
      restricted = true;
      render();
      return;
    }

    hostname = Config.normalizeHostname(url);
    contentStatus = await safeSendTabMessage(activeTab.id, { type: 'NOIRFLOW_GET_STATUS' });
    // If tab is a normal http/https page and content script didn't reply, Safari may not have site permission yet
    if (!contentStatus && /^https?:\/\//i.test(url)) {
      permissionMissing = true;
    }
    render();
  }

  init();
})();
