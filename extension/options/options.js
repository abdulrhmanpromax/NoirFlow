/**
 * NoirFlow — Options Dashboard Controller
 * Manages global controls, schedule, custom theme editor with WCAG contrast readout,
 * searchable per-site rules table, JSON import/export, and EN/AR RTL localization.
 */
(function () {
  'use strict';

  if (typeof globalThis !== 'undefined' && !globalThis.browser && globalThis.chrome) {
    globalThis.browser = globalThis.chrome;
  }

  const Config = window.NoirFlowConfig;
  const I18n = window.NoirFlowI18n;
  const Color = window.NoirFlowColor;
  const api = Config.getApi();

  let state = null;
  let toastTimer = null;

  const els = {
    sideNav: document.getElementById('sideNav'),
    sitesCountBadge: document.getElementById('sitesCountBadge'),
    toast: document.getElementById('toast'),

    globalModeSelect: document.getElementById('globalModeSelect'),
    scheduleRow: document.getElementById('scheduleRow'),
    scheduleStart: document.getElementById('scheduleStart'),
    scheduleEnd: document.getElementById('scheduleEnd'),
    defaultThemeSelect: document.getElementById('defaultThemeSelect'),
    defaultEngineSelect: document.getElementById('defaultEngineSelect'),
    engineDescText: document.getElementById('engineDescText'),
    languageSelect: document.getElementById('languageSelect'),
    respectNativeToggle: document.getElementById('respectNativeToggle'),
    rescueLogosToggle: document.getElementById('rescueLogosToggle'),
    brightenHoverToggle: document.getElementById('brightenHoverToggle'),
    globalDimSlider: document.getElementById('globalDimSlider'),
    globalDimVal: document.getElementById('globalDimVal'),
    globalContrastSlider: document.getElementById('globalContrastSlider'),
    globalContrastVal: document.getElementById('globalContrastVal'),
    globalBrightnessSlider: document.getElementById('globalBrightnessSlider'),
    globalBrightnessVal: document.getElementById('globalBrightnessVal'),

    customBgPicker: document.getElementById('customBgPicker'),
    customBgHex: document.getElementById('customBgHex'),
    customSurfacePicker: document.getElementById('customSurfacePicker'),
    customSurfaceHex: document.getElementById('customSurfaceHex'),
    customTextPicker: document.getElementById('customTextPicker'),
    customTextHex: document.getElementById('customTextHex'),
    customAccentPicker: document.getElementById('customAccentPicker'),
    customAccentHex: document.getElementById('customAccentHex'),
    contrastRatioNum: document.getElementById('contrastRatioNum'),
    contrastBadge: document.getElementById('contrastBadge'),
    saveCustomThemeBtn: document.getElementById('saveCustomThemeBtn'),
    previewCanvas: document.getElementById('previewCanvas'),
    previewCard: document.getElementById('previewCard'),
    previewLink: document.getElementById('previewLink'),
    previewButton: document.getElementById('previewButton'),

    siteSearchInput: document.getElementById('siteSearchInput'),
    addSiteForm: document.getElementById('addSiteForm'),
    addSiteInput: document.getElementById('addSiteInput'),
    sitesTableBody: document.getElementById('sitesTableBody'),
    sitesEmptyState: document.getElementById('sitesEmptyState'),

    exportBtn: document.getElementById('exportBtn'),
    importBtn: document.getElementById('importBtn'),
    importFileInput: document.getElementById('importFileInput'),
    resetAllBtn: document.getElementById('resetAllBtn')
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function broadcastState(nextState) {
    if (!api || !api.runtime || !api.runtime.sendMessage) return;
    try {
      const res = api.runtime.sendMessage({ type: 'NOIRFLOW_BROADCAST_STATE', state: nextState });
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_err) {
      // Ignore
    }
  }

  async function mutate(mutator, toastMsg) {
    state = await Config.updateState(mutator);
    broadcastState(state);
    renderAll();
    if (toastMsg) showToast(toastMsg);
  }

  function updateEngineDescription(engine) {
    const key =
      engine === 'filter' ? 'options.general.engineFilterDesc' : 'options.general.engineDynamicDesc';
    els.engineDescText.textContent = I18n.t(key);
  }

  function renderGeneral() {
    const s = state.settings;
    els.globalModeSelect.value = s.globalMode;
    els.scheduleRow.hidden = s.globalMode !== 'scheduled';
    els.scheduleStart.value = s.scheduleStart;
    els.scheduleEnd.value = s.scheduleEnd;
    els.defaultThemeSelect.value = s.activeThemeId;
    els.defaultEngineSelect.value = s.engine;
    updateEngineDescription(s.engine);
    els.languageSelect.value = s.language;

    els.respectNativeToggle.checked = s.respectNativeDark;
    els.rescueLogosToggle.checked = s.rescueLogos;
    els.brightenHoverToggle.checked = s.brightenOnHover;

    els.globalDimSlider.value = String(s.imageDimming);
    els.globalDimVal.textContent = `${s.imageDimming}%`;
    els.globalContrastSlider.value = String(s.contrast);
    els.globalContrastVal.textContent = `${s.contrast}%`;
    els.globalBrightnessSlider.value = String(s.brightness);
    els.globalBrightnessVal.textContent = `${s.brightness}%`;
  }

  function syncThemeEditorPreview() {
    const bg = els.customBgPicker.value;
    const surface = els.customSurfacePicker.value;
    const text = els.customTextPicker.value;
    const accent = els.customAccentPicker.value;

    els.previewCanvas.style.backgroundColor = bg;
    els.previewCard.style.backgroundColor = surface;
    els.previewCard.style.color = text;
    els.previewLink.style.color = accent;
    els.previewButton.style.backgroundColor = accent;

    const accentRgb = Color.parseColor(accent);
    const accentLum = accentRgb ? Color.relativeLuminance(accentRgb) : 0.5;
    els.previewButton.style.color = accentLum > 0.45 ? '#101218' : '#ffffff';

    const surfaceRgb = Color.parseColor(surface) || { r: 31, g: 35, b: 43, a: 1 };
    const textRgb = Color.parseColor(text) || { r: 236, g: 239, b: 244, a: 1 };
    const ratio = Color.contrastRatio(surfaceRgb, textRgb);
    els.contrastRatioNum.textContent = `${ratio.toFixed(2)}:1`;
    const pass = ratio >= 4.5;
    els.contrastBadge.className = 'badge ' + (pass ? 'badge-pass' : 'badge-warn');
    els.contrastBadge.textContent = I18n.t(
      pass ? 'options.themeEditor.wcagPass' : 'options.themeEditor.wcagWarn'
    );
  }

  function renderThemeEditor() {
    const ct = state.customTheme;
    els.customBgPicker.value = ct.bg;
    els.customBgHex.value = ct.bg;
    els.customSurfacePicker.value = ct.surface;
    els.customSurfaceHex.value = ct.surface;
    els.customTextPicker.value = ct.text;
    els.customTextHex.value = ct.text;
    els.customAccentPicker.value = ct.accent;
    els.customAccentHex.value = ct.accent;
    syncThemeEditorPreview();
  }

  function makeSelect(options, currentVal, onChange) {
    const sel = document.createElement('select');
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === currentVal) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  function renderSitesTable() {
    const query = (els.siteSearchInput.value || '').trim().toLowerCase();
    const allHosts = Object.keys(state.sites).sort((a, b) => a.localeCompare(b));
    els.sitesCountBadge.textContent = String(allHosts.length);

    const filtered = query ? allHosts.filter((h) => h.includes(query)) : allHosts;
    els.sitesTableBody.replaceChildren();

    if (filtered.length === 0) {
      els.sitesEmptyState.hidden = false;
      els.sitesEmptyState.textContent = I18n.t(
        allHosts.length === 0 ? 'options.sites.empty' : 'options.sites.emptySearch'
      );
      return;
    }

    els.sitesEmptyState.hidden = true;

    const modeOptions = [
      { value: 'follow', label: I18n.t('popup.followGlobal') },
      { value: 'on', label: I18n.t('popup.alwaysOn') },
      { value: 'off', label: I18n.t('popup.alwaysOff') }
    ];
    const themeOptions = [
      { value: '', label: '—' },
      { value: 'charcoal', label: I18n.t('themes.charcoal') },
      { value: 'oled', label: I18n.t('themes.oled') },
      { value: 'midnight', label: I18n.t('themes.midnight') },
      { value: 'sepia', label: I18n.t('themes.sepia') },
      { value: 'custom', label: I18n.t('themes.custom') }
    ];
    const engineOptions = [
      { value: '', label: '—' },
      { value: 'dynamic', label: I18n.t('popup.engineDynamic') },
      { value: 'filter', label: I18n.t('popup.engineFilter') }
    ];

    for (const host of filtered) {
      const rule = state.sites[host];
      const tr = document.createElement('tr');

      const tdHost = document.createElement('td');
      const hostWrap = document.createElement('div');
      hostWrap.className = 'host-cell';
      const hostText = document.createElement('span');
      hostText.textContent = host;
      hostWrap.appendChild(hostText);
      if (rule.forceDark) {
        const badge = document.createElement('span');
        badge.className = 'force-pill';
        badge.textContent = I18n.t('options.sites.overrideBadge');
        hostWrap.appendChild(badge);
      }
      tdHost.appendChild(hostWrap);

      const tdMode = document.createElement('td');
      tdMode.appendChild(
        makeSelect(modeOptions, rule.mode || 'follow', (val) => {
          mutate((draft) => {
            if (draft.sites[host]) {
              draft.sites[host].mode = val;
              draft.sites[host].updatedAt = Date.now();
            }
          });
        })
      );

      const tdTheme = document.createElement('td');
      tdTheme.appendChild(
        makeSelect(themeOptions, rule.themeId || '', (val) => {
          mutate((draft) => {
            if (draft.sites[host]) {
              if (val) draft.sites[host].themeId = val;
              else delete draft.sites[host].themeId;
              draft.sites[host].updatedAt = Date.now();
            }
          });
        })
      );

      const tdEngine = document.createElement('td');
      tdEngine.appendChild(
        makeSelect(engineOptions, rule.engine || '', (val) => {
          mutate((draft) => {
            if (draft.sites[host]) {
              if (val) draft.sites[host].engine = val;
              else delete draft.sites[host].engine;
              draft.sites[host].updatedAt = Date.now();
            }
          });
        })
      );

      const tdAdj = document.createElement('td');
      const adjParts = [];
      if (rule.imageDimming !== undefined) adjParts.push(`Img ${rule.imageDimming}%`);
      if (rule.contrast !== undefined) adjParts.push(`C ${rule.contrast}%`);
      if (rule.brightness !== undefined) adjParts.push(`B ${rule.brightness}%`);
      tdAdj.textContent = adjParts.length > 0 ? adjParts.join(' · ') : '—';

      const tdAct = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-link-danger';
      delBtn.textContent = I18n.t('options.sites.delete');
      delBtn.addEventListener('click', () => {
        mutate((draft) => {
          delete draft.sites[host];
        });
      });
      tdAct.appendChild(delBtn);

      tr.append(tdHost, tdMode, tdTheme, tdEngine, tdAdj, tdAct);
      els.sitesTableBody.appendChild(tr);
    }
  }

  function renderAll() {
    if (!state) return;
    renderGeneral();
    renderThemeEditor();
    renderSitesTable();
  }

  function wireColorPair(picker, hexInput) {
    picker.addEventListener('input', () => {
      hexInput.value = picker.value.toUpperCase();
      syncThemeEditorPreview();
    });
    hexInput.addEventListener('input', () => {
      const val = hexInput.value.trim();
      if (Config.isValidHex(val)) {
        picker.value = val;
        syncThemeEditorPreview();
      }
    });
  }

  function wireEvents() {
    // Sidebar tab navigation
    els.sideNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-item');
      if (!btn) return;
      const tab = btn.dataset.tab;
      els.sideNav.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('is-active', n === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('is-active', p.dataset.panel === tab));
    });

    // General controls
    els.globalModeSelect.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.globalMode = els.globalModeSelect.value;
      });
    });
    els.scheduleStart.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.scheduleStart = els.scheduleStart.value;
      });
    });
    els.scheduleEnd.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.scheduleEnd = els.scheduleEnd.value;
      });
    });
    els.defaultThemeSelect.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.activeThemeId = els.defaultThemeSelect.value;
      });
    });
    els.defaultEngineSelect.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.engine = els.defaultEngineSelect.value;
      });
    });
    els.languageSelect.addEventListener('change', async () => {
      const nextLang = els.languageSelect.value;
      await I18n.setLanguage(nextLang);
      await mutate((draft) => {
        draft.settings.language = nextLang;
      });
    });
    els.respectNativeToggle.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.respectNativeDark = els.respectNativeToggle.checked;
      });
    });
    els.rescueLogosToggle.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.rescueLogos = els.rescueLogosToggle.checked;
      });
    });
    els.brightenHoverToggle.addEventListener('change', () => {
      mutate((draft) => {
        draft.settings.brightenOnHover = els.brightenHoverToggle.checked;
      });
    });

    const bindRange = (slider, label, field) => {
      slider.addEventListener('input', () => {
        label.textContent = `${slider.value}%`;
      });
      slider.addEventListener('change', () => {
        mutate((draft) => {
          draft.settings[field] = Number(slider.value);
        });
      });
    };
    bindRange(els.globalDimSlider, els.globalDimVal, 'imageDimming');
    bindRange(els.globalContrastSlider, els.globalContrastVal, 'contrast');
    bindRange(els.globalBrightnessSlider, els.globalBrightnessVal, 'brightness');

    // Theme editor
    wireColorPair(els.customBgPicker, els.customBgHex);
    wireColorPair(els.customSurfacePicker, els.customSurfaceHex);
    wireColorPair(els.customTextPicker, els.customTextHex);
    wireColorPair(els.customAccentPicker, els.customAccentHex);

    els.saveCustomThemeBtn.addEventListener('click', () => {
      const bg = els.customBgPicker.value.toUpperCase();
      const surface = els.customSurfacePicker.value.toUpperCase();
      const text = els.customTextPicker.value.toUpperCase();
      const accent = els.customAccentPicker.value.toUpperCase();

      mutate((draft) => {
        draft.customTheme = {
          id: 'custom',
          labelKey: 'themes.custom',
          bg,
          surface,
          surfaceElevated: Config.shiftHexLightness(surface, 6),
          text,
          textMuted: Config.shiftHexLightness(text, -22),
          border: Config.shiftHexLightness(surface, 14),
          accent
        };
        draft.settings.activeThemeId = 'custom';
      }, I18n.t('options.themeEditor.saved'));
    });

    // Sites CRUD
    els.siteSearchInput.addEventListener('input', () => renderSitesTable());
    els.addSiteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = els.addSiteInput.value.trim();
      const host = Config.normalizeHostname(raw.includes('://') ? raw : `https://${raw}`);
      if (!host) {
        showToast(I18n.t('options.sites.invalidHost'));
        return;
      }
      els.addSiteInput.value = '';
      mutate((draft) => {
        if (!draft.sites[host]) {
          draft.sites[host] = { mode: 'on', updatedAt: Date.now() };
        }
      });
    });

    // Export / Import / Reset
    els.exportBtn.addEventListener('click', () => {
      const json = JSON.stringify(state, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noirflow-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(I18n.t('options.data.exported'));
    });

    els.importBtn.addEventListener('click', () => {
      els.importFileInput.value = '';
      els.importFileInput.click();
    });

    els.importFileInput.addEventListener('change', async () => {
      const file = els.importFileInput.files && els.importFileInput.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || (!parsed.settings && !parsed.sites && !parsed.customTheme)) {
          throw new Error('Schema mismatch');
        }
        const normalized = Config.normalizeState(parsed);
        state = await Config.saveState(normalized);
        await I18n.setLanguage(state.settings.language);
        broadcastState(state);
        renderAll();
        showToast(I18n.t('options.data.imported'));
      } catch (_err) {
        showToast(I18n.t('options.data.importError'));
      }
    });

    els.resetAllBtn.addEventListener('click', async () => {
      if (!window.confirm(I18n.t('options.data.resetConfirm'))) return;
      state = await Config.saveState(Config.DEFAULT_STATE);
      await I18n.setLanguage(state.settings.language);
      broadcastState(state);
      renderAll();
      showToast(I18n.t('options.data.resetDone'));
    });
  }

  async function init() {
    state = await Config.loadState();
    await I18n.init(state.settings.language);
    wireEvents();
    renderAll();

    if (api && api.storage && api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[Config.APP_CONFIG.storageKey]) {
          state = Config.normalizeState(changes[Config.APP_CONFIG.storageKey].newValue);
          renderAll();
        }
      });
    }
  }

  init();
})();
